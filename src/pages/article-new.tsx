import { useId, useState } from 'react';
import { toast } from 'sonner';
import { ArticleFields } from '@/components/article-fields';
import { HandleField } from '@/components/handle-field';
import { PageHeader } from '@/components/page-header';
import { SaveError } from '@/components/save-error';
import { UnsavedGuard } from '@/components/unsaved-guard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { useCreateArticle } from '@/hooks/use-articles';
import { useLeave } from '@/hooks/use-leave';
import { useUploadsRunning } from '@/hooks/use-uploads';
import { buildNewArticle, EMPTY_ARTICLE, type ArticleForm } from '@/lib/articles';
import { checkHandle, HANDLE_MAX } from '@/lib/handles';
import { errorMessage } from '@/lib/http';

const BACK = { to: '/articles', label: 'Articles' };

export function ArticleNewPage() {
  const id = useId();
  const create = useCreateArticle();
  const { leaving, leave } = useLeave();
  const { uploading, onBusyChange } = useUploadsRunning();
  const [handle, setHandle] = useState('');
  const [form, setForm] = useState<ArticleForm>(EMPTY_ARTICLE);
  const [tried, setTried] = useState(false);

  const { body, errors } = buildNewArticle(handle, form);
  const valid = !checkHandle(handle, HANDLE_MAX.article) && Object.keys(errors).length === 0;
  const dirty = Boolean(handle) || JSON.stringify(form) !== JSON.stringify(EMPTY_ARTICLE);
  // "Needs a title" and "needs an author" are not shown on fields nobody has touched yet
  const shown = tried ? errors : { ...errors, title: form.title ? errors.title : undefined, author: form.author ? errors.author : undefined };

  function save() {
    setTried(true);
    if (!valid || create.isPending || uploading) return;
    create.mutate(body, {
      onSuccess: (article) => {
        toast.success(`Article "${article.title}" created. It is on the blog now.`);
        leave(`/articles/${encodeURIComponent(article.handle)}`);
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  }

  return (
    <>
      <UnsavedGuard when={dirty && !leaving} />
      <PageHeader
        title="New article"
        description="An article of the blog. There is no draft: it is on the blog as soon as it is created."
        back={BACK}
      >
        <Button type="submit" form={`${id}-form`} disabled={!valid || create.isPending || uploading}>
          {create.isPending && <Spinner data-icon="inline-start" />}
          Create article
        </Button>
      </PageHeader>
      <SaveError title="The article was not created" error={create.error} />
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>The article</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            id={`${id}-form`}
            noValidate
            className="flex flex-col gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              save();
            }}
          >
            <HandleField
              id={`${id}-handle`}
              value={handle}
              onChange={setHandle}
              max={HANDLE_MAX.article}
              title={form.title}
              note="The last part of the article's address in the blog."
            />
            <ArticleFields form={form} errors={shown} onChange={setForm} isNew onUploadingChange={onBusyChange} />
          </form>
        </CardContent>
      </Card>
    </>
  );
}
