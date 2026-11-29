import { NewspaperIcon, PlusIcon, SearchIcon } from 'lucide-react';
import { useCallback } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { Pager } from '@/components/pager';
import { SearchBox } from '@/components/search-box';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useArticles } from '@/hooks/use-articles';
import { useListParams } from '@/hooks/use-list-params';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 25;
const COLUMNS = ['Article', 'Author', 'Tags', 'Published'];

function NewButton() {
  return (
    <Button asChild>
      <Link to="/new-article">
        <PlusIcon data-icon="inline-start" />
        New article
      </Link>
    </Button>
  );
}

/** The blog, newest first. The API searches and pages; the search and the page are in the address bar. */
export function ArticlesPage() {
  const list = useListParams();
  const { page, update } = list;
  const q = list.get('q');
  const articles = useArticles({ page, pageSize: PAGE_SIZE, q: q || undefined });
  const onSearch = useCallback((value: string) => update({ q: value || null }), [update]);

  return (
    <>
      <PageHeader title="Articles" description="The articles of the blog, newest first by their published time.">
        <NewButton />
      </PageHeader>
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={q} onSearch={onSearch} label="Search articles" placeholder="Search articles" />
      </div>

      {articles.isPending ? (
        <TableSkeleton columns={COLUMNS} />
      ) : articles.isError ? (
        <ErrorState
          title="Could not load the articles"
          error={articles.error}
          onRetry={() => void articles.refetch()}
        />
      ) : articles.data.total === 0 && !q ? (
        <EmptyState icon={NewspaperIcon} title="No articles yet" description="The blog is empty.">
          <NewButton />
        </EmptyState>
      ) : articles.data.total === 0 ? (
        <EmptyState
          icon={SearchIcon}
          title="No articles match"
          description="The search looks in the title, the handle, the author and the excerpt, and for a whole tag."
        >
          <Button variant="outline" size="sm" onClick={() => update({ q: null })}>
            Clear search
          </Button>
        </EmptyState>
      ) : (
        <>
          {articles.data.items.length === 0 ? (
            <EmptyState
              icon={SearchIcon}
              title="This page is empty"
              description="There are fewer articles than this page number needs."
            >
              <Button variant="outline" size="sm" onClick={() => list.setPage(1)}>
                Go to the first page
              </Button>
            </EmptyState>
          ) : (
            <div
              className={cn(
                'rounded-lg border bg-card transition-opacity',
                articles.isPlaceholderData && 'opacity-60',
              )}
              aria-busy={articles.isPlaceholderData}
            >
              <Table>
                <caption className="sr-only">Articles</caption>
                <TableHeader>
                  <TableRow>
                    {COLUMNS.map((column) => (
                      <TableHead key={column}>{column}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {articles.data.items.map((article) => (
                    <TableRow key={article.handle}>
                      <TableCell>
                        <Link
                          to={`/articles/${encodeURIComponent(article.handle)}`}
                          className="block max-w-64 truncate font-medium underline-offset-4 hover:underline lg:max-w-96"
                        >
                          {article.title || article.handle}
                        </Link>
                        <div className="max-w-64 truncate font-mono text-xs text-muted-foreground lg:max-w-96">
                          {article.handle}
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{article.author}</TableCell>
                      <TableCell>
                        <div className="flex max-w-56 flex-wrap gap-1">
                          {article.tags.map((tag) => (
                            <Badge key={tag} variant="secondary">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{formatDateTime(article.publishedAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <Pager
            page={articles.data.page}
            pageSize={articles.data.pageSize}
            total={articles.data.total}
            shown={articles.data.items.length}
            noun="articles"
            busy={articles.isPlaceholderData}
            onPage={list.setPage}
          />
        </>
      )}
    </>
  );
}
