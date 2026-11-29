import { FileTextIcon } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { usePages } from '@/hooks/use-content';
import { formatDateTime } from '@/lib/format';

const COLUMNS = ['Page', 'Slug', 'Last saved'];

export function ContentPagesPage() {
  const pages = usePages();
  return (
    <>
      <PageHeader
        title="Pages"
        description="The pages of the shop. Each one is a list of sections that the storefront draws top to bottom."
      />
      {pages.isPending ? (
        <TableSkeleton columns={COLUMNS} />
      ) : pages.isError ? (
        <ErrorState
          title="Could not load the pages"
          error={pages.error}
          onRetry={() => void pages.refetch()}
        />
      ) : pages.data.length === 0 ? (
        <EmptyState
          icon={FileTextIcon}
          title="No pages"
          description="The shop has no pages. They are created by the API's seed data."
        />
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <caption className="sr-only">Pages</caption>
            <TableHeader>
              <TableRow>
                {COLUMNS.map((column) => (
                  <TableHead key={column}>{column}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {pages.data.map((page) => (
                <TableRow key={page.slug}>
                  <TableCell>
                    <Link
                      to={`/content/pages/${encodeURIComponent(page.slug)}`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {page.title || page.slug}
                    </Link>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{page.slug}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTime(page.updatedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
