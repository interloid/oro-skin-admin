import { useId, useState } from 'react';
import { toast } from 'sonner';
import { HandleField } from '@/components/handle-field';
import { PageHeader } from '@/components/page-header';
import { SaveError } from '@/components/save-error';
import { UnsavedGuard } from '@/components/unsaved-guard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { useCreatePage, usePages } from '@/hooks/use-content';
import { useLeave } from '@/hooks/use-leave';
import { PROTECTED_PAGE_PREFIX } from '@/lib/content';
import { checkHandle, HANDLE_MAX } from '@/lib/handles';
import { errorMessage } from '@/lib/http';

const BACK = { to: '/content/pages', label: 'Pages' };
/** Not a slug (a slug has no underscore), so it cannot clash with a page */
const EMPTY = '_empty';

/** A new page: its slug, its title, and either no sections or a copy of an existing page. */
export function PageNewPage() {
  const id = useId();
  const pages = usePages();
  const create = useCreatePage();
  const { leaving, leave } = useLeave();
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [copyFrom, setCopyFrom] = useState(EMPTY);

  const dirty = Boolean(slug || title.trim() || copyFrom !== EMPTY);
  const taken = pages.data?.some((page) => page.slug === slug) ?? false;
  const slugRule = slug.startsWith(PROTECTED_PAGE_PREFIX)
    ? `A page whose slug starts with "${PROTECTED_PAGE_PREFIX}" can never be deleted again: the API keeps those for the account area. Pick another slug.`
    : taken
      ? 'A page with this slug exists already.'
      : null;
  const titleError = title.trim() ? null : 'A page needs a title.';
  const valid = !checkHandle(slug, HANDLE_MAX.page) && !slugRule && !titleError;

  function save() {
    create.mutate(
      { slug, title, copyFrom: copyFrom === EMPTY ? undefined : copyFrom },
      {
        onSuccess: (page) => {
          toast.success(`Page "${page.title}" created.`);
          leave(`/content/pages/${encodeURIComponent(page.slug)}`);
        },
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  }

  return (
    <>
      <UnsavedGuard when={dirty && !leaving} />
      <PageHeader
        title="New page"
        description="A page of the shop, at /pages/ and its slug. It is live as soon as it is created."
        back={BACK}
      />
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>The page</h2>
          </CardTitle>
          <CardDescription>
            After this step the page opens in the editor, where you add, order and fill its sections.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            id={`${id}-form`}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (valid && !create.isPending) save();
            }}
          >
            <FieldGroup>
              <Field data-invalid={title && titleError ? true : undefined}>
                <FieldLabel htmlFor={`${id}-title`}>Title</FieldLabel>
                <Input id={`${id}-title`} value={title} maxLength={255} onChange={(event) => setTitle(event.target.value)} />
                {title && titleError && <FieldError>{titleError}</FieldError>}
              </Field>
              <HandleField
                id={`${id}-slug`}
                label="Slug"
                value={slug}
                onChange={setSlug}
                max={HANDLE_MAX.page}
                title={title}
                note={`The shop shows the page at /pages/${slug || 'your-slug'}.`}
                extraError={slugRule}
              />
              <Field>
                <FieldLabel htmlFor={`${id}-copy`}>Start with</FieldLabel>
                <Select value={copyFrom} onValueChange={setCopyFrom}>
                  <SelectTrigger id={`${id}-copy`} className="w-full max-w-sm" aria-describedby={`${id}-copy-note`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value={EMPTY}>An empty page (no sections)</SelectItem>
                      {(pages.data ?? []).map((page) => (
                        <SelectItem key={page.slug} value={page.slug}>
                          A copy of "{page.title || page.slug}" ({page.slug})
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <FieldDescription id={`${id}-copy-note`}>
                  {pages.isPending
                    ? 'Loading the pages that can be copied.'
                    : pages.isError
                      ? `The pages that can be copied could not be loaded (${errorMessage(pages.error)}). An empty page can still be created.`
                      : 'A copy takes every section and the search engine fields of the chosen page as they are now. Only the slug and the title are new.'}
                </FieldDescription>
              </Field>
              <SaveError title="The page was not created" error={create.error} />
            </FieldGroup>
          </form>
        </CardContent>
        <CardFooter>
          <Button type="submit" form={`${id}-form`} disabled={!valid || create.isPending}>
            {create.isPending && <Spinner data-icon="inline-start" />}
            Create page
          </Button>
        </CardFooter>
      </Card>
    </>
  );
}
