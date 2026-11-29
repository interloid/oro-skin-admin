import { ImageOffIcon, UploadIcon } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { FieldDescription, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { useUploadImage } from '@/hooks/use-uploads';
import { describeUpload, IMAGE_ACCEPT, isPreviewable, uploadRefusal, type UploadFolder } from '@/lib/uploads';

/**
 * An image field: the typed path or URL, a small preview, and an "Upload" button that stores a file
 * (`POST /admin/uploads`) and puts the answered `url` into the field. The caller keeps the label, its own
 * error and the hint; the upload's refusal and success lines are shown here.
 *
 * `onChange` may be called seconds after the click, when the upload ends. The latest `onChange` is used
 * then, not the one of the render the click happened in, so other edits made meanwhile are kept.
 */
export function ImageInput({
  id,
  value,
  onChange,
  folder,
  label,
  maxLength,
  invalid,
  placeholder = '/images/photo.webp or https://...',
  describedBy,
  onBusyChange,
  children,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  folder: UploadFolder;
  /** What the field is called, for the upload button's name ("Image 2") */
  label: string;
  maxLength?: number;
  invalid?: boolean;
  placeholder?: string;
  /** Ids of the caller's error or hint */
  describedBy?: string;
  /** Called with true when an upload starts and false when it ends (or the field goes away mid-upload) */
  onBusyChange?: (busy: boolean) => void;
  /** Extra controls at the end of the row, such as a remove button */
  children?: ReactNode;
}) {
  const upload = useUploadImage(folder);
  const fileInput = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState('');
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);

  const latest = useRef({ onChange, onBusyChange });
  useLayoutEffect(() => {
    latest.current = { onChange, onBusyChange };
  });

  const busy = upload.isPending;
  useEffect(() => {
    if (!busy) return;
    latest.current.onBusyChange?.(true);
    return () => latest.current.onBusyChange?.(false);
  }, [busy]);

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Cleared so that picking the same file again (after a refusal) fires a change.
    event.target.value = '';
    if (!file) return;
    setNote('');
    upload.mutate(file, {
      onSuccess: (stored) => {
        latest.current.onChange(stored.url);
        setNote(describeUpload(file.name, stored));
      },
    });
  }

  function type(text: string) {
    if (upload.isError) upload.reset();
    setNote('');
    onChange(text);
  }

  const errorId = `${id}-upload-error`;
  const noteId = `${id}-upload-note`;
  const src = value.trim();
  const showImage = isPreviewable(src) && brokenSrc !== src;
  const described = [describedBy, upload.isError ? errorId : undefined, note ? noteId : undefined]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted text-muted-foreground">
          {showImage ? (
            <img
              key={src}
              src={src}
              alt=""
              className="size-full object-cover"
              onError={() => setBrokenSrc(src)}
            />
          ) : (
            <ImageOffIcon className="size-4" aria-hidden="true" />
          )}
        </span>
        <Input
          id={id}
          value={value}
          maxLength={maxLength}
          spellCheck={false}
          autoComplete="off"
          placeholder={placeholder}
          readOnly={busy}
          aria-invalid={invalid || upload.isError ? true : undefined}
          aria-describedby={described || undefined}
          onChange={(event) => type(event.target.value)}
        />
        <Button
          type="button"
          variant="outline"
          aria-label={busy ? `Uploading a file for ${label}` : `Upload a file for ${label}`}
          disabled={busy}
          onClick={() => fileInput.current?.click()}
        >
          {busy ? <Spinner data-icon="inline-start" aria-hidden="true" /> : <UploadIcon data-icon="inline-start" aria-hidden="true" />}
          <span aria-hidden="true">{busy ? 'Uploading' : 'Upload'}</span>
        </Button>
        {children}
        <input
          ref={fileInput}
          type="file"
          accept={IMAGE_ACCEPT}
          className="hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={pick}
        />
      </div>
      {upload.isError && <FieldError id={errorId}>{uploadRefusal(upload.error)}</FieldError>}
      {/* Always in the page, so screen readers announce the line when it appears */}
      <div aria-live="polite" className="empty:hidden">
        {note && <FieldDescription id={noteId}>{note}</FieldDescription>}
      </div>
    </div>
  );
}
