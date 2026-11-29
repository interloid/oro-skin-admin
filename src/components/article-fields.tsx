import { useId } from 'react';
import { ChipInput } from '@/components/chip-input';
import { HtmlField } from '@/components/html-field';
import { ImageInput } from '@/components/image-input';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  ARTICLE_LIMITS,
  ARTICLE_TAGS,
  READING_MINUTES,
  type ArticleErrors,
  type ArticleForm,
} from '@/lib/articles';

/** The fields of an article, the same on the "new" screen and in the editor. */
export function ArticleFields({
  form,
  errors,
  onChange,
  isNew,
  onUploadingChange,
}: {
  form: ArticleForm;
  errors: ArticleErrors;
  onChange: (form: ArticleForm) => void;
  /** A new article may leave the published time and the reading minutes to the API */
  isNew: boolean;
  /** True while an image upload runs: the screen keeps its save button off until it ends */
  onUploadingChange?: (busy: boolean) => void;
}) {
  const id = useId();
  const set = (changes: Partial<ArticleForm>) => onChange({ ...form, ...changes });
  return (
    <FieldGroup>
      <Field data-invalid={errors.title ? true : undefined}>
        <FieldLabel htmlFor={`${id}-title`}>Title</FieldLabel>
        <Input
          id={`${id}-title`}
          value={form.title}
          maxLength={ARTICLE_LIMITS.title}
          aria-invalid={errors.title ? true : undefined}
          onChange={(event) => set({ title: event.target.value })}
        />
        {errors.title && <FieldError>{errors.title}</FieldError>}
      </Field>
      <div className="grid gap-5 md:grid-cols-2">
        <Field data-invalid={errors.author ? true : undefined}>
          <FieldLabel htmlFor={`${id}-author`}>Author</FieldLabel>
          <Input
            id={`${id}-author`}
            value={form.author}
            maxLength={ARTICLE_LIMITS.author}
            aria-invalid={errors.author ? true : undefined}
            onChange={(event) => set({ author: event.target.value })}
          />
          {errors.author && <FieldError>{errors.author}</FieldError>}
        </Field>
        <Field data-invalid={errors.publishedAt ? true : undefined}>
          <FieldLabel htmlFor={`${id}-published`}>Published</FieldLabel>
          <Input
            id={`${id}-published`}
            type="datetime-local"
            value={form.publishedAt}
            className="w-fit"
            aria-invalid={errors.publishedAt ? true : undefined}
            aria-describedby={`${id}-published-note`}
            onChange={(event) => set({ publishedAt: event.target.value })}
          />
          {errors.publishedAt && <FieldError>{errors.publishedAt}</FieldError>}
          <FieldDescription id={`${id}-published-note`}>
            In your own time zone. {isNew && 'Empty = now. '}The blog lists newest first by this. There is
            no draft: an article is on the blog as soon as it exists, also with a time in the future.
          </FieldDescription>
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor={`${id}-tags`}>Tags</FieldLabel>
        <ChipInput
          id={`${id}-tags`}
          values={form.tags}
          onChange={(tags) => set({ tags })}
          maxItems={ARTICLE_TAGS.maxItems}
          maxLength={ARTICLE_TAGS.maxLength}
          placeholder="Type a tag and press Enter"
          describedBy={`${id}-tags-note`}
        />
        <FieldDescription id={`${id}-tags-note`}>
          The topic pills of the blog. Enter or a comma adds one. At most {ARTICLE_TAGS.maxItems}, no repeats.
        </FieldDescription>
      </Field>
      <div className="grid gap-5 md:grid-cols-2">
        <Field data-invalid={errors.image ? true : undefined}>
          <FieldLabel htmlFor={`${id}-image`}>Image</FieldLabel>
          <ImageInput
            id={`${id}-image`}
            value={form.image}
            onChange={(image) => set({ image })}
            folder="articles"
            label="the article image"
            maxLength={ARTICLE_LIMITS.image}
            placeholder="/images/blog-glow.webp or https://..."
            invalid={Boolean(errors.image)}
            describedBy={`${id}-image-hint`}
            onBusyChange={onUploadingChange}
          />
          {errors.image ? (
            <FieldError id={`${id}-image-hint`}>{errors.image}</FieldError>
          ) : (
            <FieldDescription id={`${id}-image-hint`}>
              A path on the shop's own domain or a full URL, or upload a JPEG, PNG, WebP, AVIF or GIF file.
              Empty for no image.
            </FieldDescription>
          )}
        </Field>
        <Field data-invalid={errors.imageAlt ? true : undefined}>
          <FieldLabel htmlFor={`${id}-alt`}>Image description</FieldLabel>
          <Input
            id={`${id}-alt`}
            value={form.imageAlt}
            maxLength={ARTICLE_LIMITS.imageAlt}
            aria-invalid={errors.imageAlt ? true : undefined}
            onChange={(event) => set({ imageAlt: event.target.value })}
          />
          {errors.imageAlt ? (
            <FieldError>{errors.imageAlt}</FieldError>
          ) : (
            <FieldDescription>What the image shows, for people who cannot see it (the alt text).</FieldDescription>
          )}
        </Field>
      </div>
      <Field data-invalid={errors.excerpt ? true : undefined}>
        <FieldLabel htmlFor={`${id}-excerpt`}>Excerpt</FieldLabel>
        <Textarea
          id={`${id}-excerpt`}
          value={form.excerpt}
          rows={3}
          maxLength={ARTICLE_LIMITS.excerpt}
          aria-invalid={errors.excerpt ? true : undefined}
          onChange={(event) => set({ excerpt: event.target.value })}
        />
        {errors.excerpt ? (
          <FieldError>{errors.excerpt}</FieldError>
        ) : (
          <FieldDescription>Plain text, shown in the lists of the blog.</FieldDescription>
        )}
      </Field>
      <HtmlField
        id={`${id}-content`}
        label="Content (HTML)"
        value={form.contentHtml}
        onChange={(contentHtml) => set({ contentHtml })}
        maxLength={ARTICLE_LIMITS.contentHtml}
        rows={14}
        error={errors.contentHtml}
        emptyPreview="The article has no text."
      />
      <Field data-invalid={errors.readingMinutes ? true : undefined}>
        <FieldLabel htmlFor={`${id}-minutes`}>Reading minutes</FieldLabel>
        <Input
          id={`${id}-minutes`}
          value={form.readingMinutes}
          inputMode="numeric"
          autoComplete="off"
          className="w-24 tabular-nums"
          aria-invalid={errors.readingMinutes ? true : undefined}
          aria-describedby={`${id}-minutes-note`}
          onChange={(event) => set({ readingMinutes: event.target.value })}
        />
        {errors.readingMinutes && <FieldError>{errors.readingMinutes}</FieldError>}
        <FieldDescription id={`${id}-minutes-note`}>
          {isNew
            ? `Empty = the API works it out from the text (200 words a minute, at least 1). Or ${READING_MINUTES.min} to ${READING_MINUTES.max}.`
            : `${READING_MINUTES.min} to ${READING_MINUTES.max}. It is not worked out again when the content changes: set it here.`}
        </FieldDescription>
      </Field>
    </FieldGroup>
  );
}
