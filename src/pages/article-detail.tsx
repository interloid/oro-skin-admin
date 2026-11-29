import { SearchXIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { ArticleFields } from '@/components/article-fields';
import { DeleteCard } from '@/components/delete-card';
import { PageHeader } from '@/components/page-header';
import { SaveError } from '@/components/save-error';
import { EmptyState, ErrorState } from '@/components/states';
import { UnsavedGuard } from '@/components/unsaved-guard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useArticle, useDeleteArticle, useUpdateArticle } from '@/hooks/use-articles';
import { useLeave } from '@/hooks/use-leave';
import { useUploadsRunning } from '@/hooks/use-uploads';
import { articleChanges, articleToForm, type ArticleForm } from '@/lib/articles';
import { formatDateTime } from '@/lib/format';
import { errorMessage, isApiError } from '@/lib/http';
import type { AdminArticle } from '@/lib/schemas';

const BACK = { to: '/articles', label: 'Articles' };

export function ArticleDetailPage() {
  const { handle = '' } = useParams();
  const query = useArticle(handle);
  const [version, setVersion] = useState(0);

  if (query.isPending) {
    return (
      <>
        <PageHeader title="Article" back={BACK} />
        <div className="flex flex-col gap-4" role="status" aria-label="Loading the article">
          <Skeleton className="h-96" />
          <Skeleton className="h-64" />
        </div>
      </>
    );
  }
  if (query.isError && isApiError(query.error) && query.error.status === 404) {
    return (
      <>
        <PageHeader title="Article not found" back={BACK} />
        <EmptyState
          icon={SearchXIcon}
          title={`No article "${handle}"`}
          description="There is no article with this handle."
        >
          <Button asChild variant="outline" size="sm">
            <Link to="/articles">Back to articles</Link>
          </Button>
        </EmptyState>
      </>
    );
  }
  if (query.isError) {
    return (
      <>
        <PageHeader title="Article" back={BACK} />
        <ErrorState title="Could not load the article" error={query.error} onRetry={() => void query.refetch()} />
      </>
    );
  }
  // The editor works on a copy of what was read. After a save it starts again from the API's answer.
  return (
    <Editor
      key={`${handle}:${version}`}
      stored={query.data}
      onSaved={() => setVersion((current) => current + 1)}
    />
  );
}

function Editor({ stored, onSaved }: { stored: AdminArticle; onSaved: () => void }) {
  const id = useId();
  const update = useUpdateArticle(stored.handle);
  const remove = useDeleteArticle(stored.handle);
  const { leaving, leave } = useLeave();
  const { uploading, onBusyChange } = useUploadsRunning();
  const [start] = useState<ArticleForm>(() => articleToForm(stored));
  const [form, setForm] = useState<ArticleForm>(start);

  const { changes, errors } = articleChanges(stored, start, form);
  // A field that was touched and is now invalid is a change that is not in `changes`
  const dirty = Object.keys(changes).length > 0 || Object.keys(errors).length > 0;
  const canSave = Object.keys(errors).length === 0 && Object.keys(changes).length > 0 && !update.isPending && !uploading;

  function save() {
    if (!canSave) return;
    update.mutate(changes, {
      onSuccess: (saved) => {
        toast.success(`Article "${saved.title}" saved. The blog shows it now.`);
        onSaved();
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  }

  function removeArticle() {
    remove.mutate(undefined, {
      onSuccess: () => {
        toast.success(`Article "${stored.title}" deleted.`);
        leave('/articles');
      },
    });
  }

  return (
    <>
      <UnsavedGuard when={dirty && !leaving} />
      <PageHeader
        title={stored.title || stored.handle}
        description={
          <>
            Article <span className="font-mono text-xs">{stored.handle}</span>. Last saved{' '}
            {formatDateTime(stored.updatedAt)}.
          </>
        }
        back={BACK}
      >
        <div className="flex items-center gap-2">
          {dirty && <Badge variant="outline">Not saved</Badge>}
          <Button variant="outline" disabled={!dirty || update.isPending} onClick={onSaved}>
            Undo all changes
          </Button>
          <Button type="submit" form={`${id}-form`} disabled={!canSave}>
            {update.isPending && <Spinner data-icon="inline-start" />}
            Save article
          </Button>
        </div>
      </PageHeader>
      <SaveError title="The article was not saved" error={update.error} />
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>The article</h2>
          </CardTitle>
          <CardDescription>
            A save is live at once. The handle cannot be changed: it is in the address of the article.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            id={`${id}-form`}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              save();
            }}
          >
            <ArticleFields form={form} errors={errors} onChange={setForm} isNew={false} onUploadingChange={onBusyChange} />
          </form>
        </CardContent>
      </Card>
      <DeleteCard
        what="article"
        name={stored.title || stored.handle}
        description="Takes the article off the blog at once. Links to it then lead to &quot;not found&quot;. The API does not check for such links."
        consequence={`The article "${stored.handle}" and its text are removed from the blog at once. This cannot be undone.`}
        pending={remove.isPending}
        error={remove.error}
        onDelete={removeArticle}
        onReset={() => remove.reset()}
      />
    </>
  );
}
