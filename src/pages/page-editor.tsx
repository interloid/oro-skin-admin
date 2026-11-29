import { ArrowDownIcon, ArrowUpIcon, PlusIcon, SearchXIcon, Trash2Icon } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { DeleteCard } from '@/components/delete-card';
import { JsonField } from '@/components/json-field';
import { PageHeader } from '@/components/page-header';
import { SaveError } from '@/components/save-error';
import { EmptyState, ErrorState } from '@/components/states';
import { UnsavedGuard } from '@/components/unsaved-guard';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { useDeletePage, usePage, useReplacePage, useSectionTypes } from '@/hooks/use-content';
import { useLeave } from '@/hooks/use-leave';
import {
  addSection,
  formatJson,
  isJsonObject,
  moveItem,
  moveSection,
  pageDeleteBlock,
  parseJsonObject,
  removeSection,
  sameJson,
  sectionTypes,
  setPageTitle,
  setSectionProps,
  setSeoField,
  type PageJson,
} from '@/lib/content';
import { errorMessage, isApiError } from '@/lib/http';

const BACK = { to: '/content/pages', label: 'Pages' };

export function PageEditorPage() {
  const { slug = '' } = useParams();
  const query = usePage(slug);
  const [version, setVersion] = useState(0);

  if (query.isPending) {
    return (
      <>
        <PageHeader title="Page" back={BACK} />
        <div className="flex flex-col gap-4" role="status" aria-label="Loading the page">
          <Skeleton className="h-40" />
          <Skeleton className="h-96" />
        </div>
      </>
    );
  }
  if (query.isError && isApiError(query.error) && query.error.status === 404) {
    return (
      <>
        <PageHeader title="Page not found" back={BACK} />
        <EmptyState icon={SearchXIcon} title={`No page "${slug}"`} description="There is no page with this slug.">
          <Button asChild variant="outline" size="sm">
            <Link to="/content/pages">Back to pages</Link>
          </Button>
        </EmptyState>
      </>
    );
  }
  if (query.isError) {
    return (
      <>
        <PageHeader title="Page" back={BACK} />
        <ErrorState title="Could not load the page" error={query.error} onRetry={() => void query.refetch()} />
      </>
    );
  }
  // The editor works on a copy of what was read. After a save it starts again from the API's answer.
  return (
    <Editor
      key={`${slug}:${version}`}
      stored={query.data}
      onSaved={() => setVersion((current) => current + 1)}
    />
  );
}

/** What the editor keeps beside the page: a stable key per section, and the text of its open JSON editor. */
interface Row {
  key: number;
  /** The text of the props editor while it is open; null when closed */
  text: string | null;
}

function Editor({ stored, onSaved }: { stored: PageJson; onSaved: () => void }) {
  const id = useId();
  const replace = useReplacePage(stored.slug);
  const deletePage = useDeletePage(stored.slug);
  const { leaving, leave } = useLeave();
  const [newType, setNewType] = useState('');
  // The types in use on every page are read when the field is first used: one request per page
  const [wantTypes, setWantTypes] = useState(false);
  const knownTypes = useSectionTypes(wantTypes);
  // `draft` is always the object that was read, changed only where the admin edited: keys the portal
  // does not know stay where they were. `rows` runs parallel to `draft.sections`.
  const [draft, setDraft] = useState<PageJson>(stored);
  const [rows, setRows] = useState<Row[]>(() => stored.sections.map((_, key) => ({ key, text: null })));
  const [removing, setRemoving] = useState<number | null>(null);

  const propErrors = rows.map((row) => {
    if (row.text === null) return null;
    const parsed = parseJsonObject(row.text);
    return parsed.ok ? null : parsed.message;
  });
  const titleError = draft.title.trim() ? null : 'A page needs a title.';
  const invalid = titleError !== null || propErrors.some((error) => error !== null);
  const changed = !sameJson(draft, stored);
  // An open editor whose text does not parse is a change that is not in `draft` yet
  const dirty = changed || propErrors.some((error) => error !== null);

  const seo = isJsonObject(draft.seo) ? draft.seo : null;
  const seoFields = seo ? Object.entries(seo).filter(([, value]) => typeof value === 'string') : [];

  function editProps(index: number, text: string) {
    setRows((current) => current.map((row, position) => (position === index ? { ...row, text } : row)));
    const parsed = parseJsonObject(text);
    if (parsed.ok) setDraft((current) => setSectionProps(current, index, parsed.value));
  }

  function toggleProps(index: number) {
    setRows((current) =>
      current.map((row, position) => {
        if (position !== index) return row;
        if (row.text === null) return { ...row, text: formatJson(draft.sections[index]?.props ?? {}) };
        // Closing drops a text that does not parse: the section keeps its last valid props
        return { ...row, text: null };
      }),
    );
  }

  function move(index: number, delta: number) {
    setDraft((current) => moveSection(current, index, delta));
    setRows((current) => moveItem(current, index, delta));
  }

  function remove(index: number) {
    setDraft((current) => removeSection(current, index));
    setRows((current) => current.filter((_, position) => position !== index));
  }

  function add() {
    const type = newType.trim();
    if (!type) return;
    setDraft((current) => addSection(current, type));
    // The new section opens with its empty content, ready to be filled in
    setRows((current) => [
      ...current,
      { key: current.reduce((highest, row) => Math.max(highest, row.key), -1) + 1, text: formatJson({}) },
    ]);
    setNewType('');
  }

  function removePage() {
    deletePage.mutate(undefined, {
      onSuccess: () => {
        toast.success(`Page "${stored.title || stored.slug}" deleted.`);
        leave('/content/pages');
      },
    });
  }

  // The types of this page are offered at once; the ones of the other pages join when they have loaded
  const suggestions = [...new Set([...(knownTypes.data ?? []), ...sectionTypes([draft])])].sort((a, b) =>
    a.localeCompare(b),
  );

  function save() {
    replace.mutate(draft, {
      onSuccess: (saved) => {
        toast.success(`Page "${saved.title}" saved. The shop shows it now.`);
        onSaved();
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  }

  const removingSection = removing === null ? undefined : draft.sections[removing];
  return (
    <>
      <UnsavedGuard when={dirty && !leaving} />
      <PageHeader
        title={stored.title || stored.slug}
        description={
          <>
            Page <span className="font-mono text-xs">{stored.slug}</span>. Saving replaces the whole page
            in the live shop.
          </>
        }
        back={BACK}
      >
        <div className="flex items-center gap-2">
          {dirty && <Badge variant="outline">Not saved</Badge>}
          <Button variant="outline" disabled={!dirty || replace.isPending} onClick={onSaved}>
            Undo all changes
          </Button>
          <Button disabled={!changed || invalid || replace.isPending} onClick={save}>
            {replace.isPending && <Spinner data-icon="inline-start" />}
            Save page
          </Button>
        </div>
      </PageHeader>

      <SaveError title="The page was not saved" error={replace.error} />

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Title and search engines</h2>
          </CardTitle>
          <CardDescription>
            {seo
              ? 'The title of the page, and what search engines and the browser tab show.'
              : 'The title of the page. This page has no SEO fields of its own.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field data-invalid={titleError ? true : undefined}>
              <FieldLabel htmlFor={`${id}-title`}>Title</FieldLabel>
              <Input
                id={`${id}-title`}
                value={draft.title}
                aria-invalid={titleError ? true : undefined}
                onChange={(event) => setDraft((current) => setPageTitle(current, event.target.value))}
              />
              {titleError && <FieldError>{titleError}</FieldError>}
            </Field>
            {seoFields.map(([field, value]) => (
              <Field key={field}>
                <FieldLabel htmlFor={`${id}-seo-${field}`}>SEO {field}</FieldLabel>
                {field === 'description' ? (
                  <Textarea
                    id={`${id}-seo-${field}`}
                    value={String(value)}
                    rows={3}
                    onChange={(event) => setDraft((current) => setSeoField(current, field, event.target.value))}
                  />
                ) : (
                  <Input
                    id={`${id}-seo-${field}`}
                    value={String(value)}
                    onChange={(event) => setDraft((current) => setSeoField(current, field, event.target.value))}
                  />
                )}
              </Field>
            ))}
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Sections</h2>
          </CardTitle>
          <CardDescription>
            {draft.sections.length} {draft.sections.length === 1 ? 'section' : 'sections'}, drawn top to
            bottom. Move or remove a section, or edit its content as JSON. The storefront decides what
            each key means, so change values and keep the keys.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {draft.sections.length === 0 ? (
            <p className="text-sm text-muted-foreground">This page has no sections: the shop shows it empty.</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {draft.sections.map((section, index) => {
                const row = rows[index];
                const label = `${section.type} (${section.id})`;
                return (
                  <li key={row?.key ?? index} className="flex flex-col gap-3 rounded-lg border p-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="w-6 text-sm text-muted-foreground tabular-nums">{index + 1}</span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{section.type}</div>
                        <div className="truncate font-mono text-xs text-muted-foreground">{section.id}</div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="outline"
                          size="icon-sm"
                          aria-label={`Move ${label} up`}
                          disabled={index === 0}
                          onClick={() => move(index, -1)}
                        >
                          <ArrowUpIcon aria-hidden="true" />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon-sm"
                          aria-label={`Move ${label} down`}
                          disabled={index === draft.sections.length - 1}
                          onClick={() => move(index, 1)}
                        >
                          <ArrowDownIcon aria-hidden="true" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          aria-expanded={row?.text !== null}
                          onClick={() => toggleProps(index)}
                        >
                          {row?.text === null ? 'Edit content' : 'Close editor'}
                        </Button>
                        <Button
                          variant="outline"
                          size="icon-sm"
                          aria-label={`Remove ${label}`}
                          onClick={() => setRemoving(index)}
                        >
                          <Trash2Icon aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                    {row && row.text !== null && (
                      <JsonField
                        label={`Content of ${label}, as JSON`}
                        description="A JSON object. It is kept as you type while it is valid."
                        value={row.text}
                        error={propErrors[index] ?? null}
                        onChange={(text) => editProps(index, text)}
                      />
                    )}
                  </li>
                );
              })}
            </ol>
          )}
          {invalid && (
            <FieldDescription className="pt-3 text-destructive" role="status">
              Saving is off until every open editor holds valid JSON and the page has a title.
            </FieldDescription>
          )}
          <form
            className="mt-4 border-t pt-4"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              add();
            }}
          >
            <Field>
              <FieldLabel htmlFor={`${id}-new-type`}>Add a section</FieldLabel>
              <div className="flex flex-wrap gap-2">
                <Input
                  id={`${id}-new-type`}
                  value={newType}
                  maxLength={100}
                  list={`${id}-types`}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Section type, such as rich-text"
                  className="max-w-sm min-w-48 flex-1"
                  aria-describedby={`${id}-new-type-note`}
                  onFocus={() => setWantTypes(true)}
                  onChange={(event) => {
                    setWantTypes(true);
                    setNewType(event.target.value);
                  }}
                />
                <datalist id={`${id}-types`}>
                  {suggestions.map((type) => (
                    <option key={type} value={type} />
                  ))}
                </datalist>
                <Button type="submit" variant="outline" disabled={!newType.trim()}>
                  <PlusIcon data-icon="inline-start" />
                  Add section
                </Button>
              </div>
              <FieldDescription id={`${id}-new-type-note`}>
                The type decides what the storefront draws. The field offers the types the pages of the
                shop use today{knownTypes.isFetching ? ' (loading them)' : ''}
                {knownTypes.isError ? ' (only the ones of this page: the others could not be loaded)' : ''}; a
                type the storefront does not know is not shown. The section is added at the end with
                an id of its own and empty content ({'{}'}): fill it in, move it, then save the page.
              </FieldDescription>
            </Field>
          </form>
        </CardContent>
      </Card>

      <DeleteCard
        what="page"
        name={stored.title || stored.slug}
        description={
          <>
            Takes the page out of the shop at once: its address <span className="font-mono text-xs">/pages/{stored.slug}</span>{' '}
            then shows "not found". Links to it in the menus are not removed.
          </>
        }
        consequence={`The page "${stored.slug}" and all its sections are removed from the shop at once. This cannot be undone${dirty ? ', and the changes on this screen that are not saved are lost' : ''}.`}
        blocked={pageDeleteBlock(stored.slug)}
        pending={deletePage.isPending}
        error={deletePage.error}
        onDelete={removePage}
        onReset={() => deletePage.reset()}
      />

      <AlertDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this section?</AlertDialogTitle>
            <AlertDialogDescription>
              {removingSection
                ? `"${removingSection.type}" (${removingSection.id}) is taken off the page with all its content. `
                : ''}
              Nothing changes in the shop until you save the page, and "Undo all changes" brings it back
              before that.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep the section</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (removing !== null) remove(removing);
                setRemoving(null);
              }}
            >
              Remove the section
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
