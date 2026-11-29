import { LayersIcon, PlusIcon } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useCollections } from '@/hooks/use-collections';
import { formatNumber } from '@/lib/format';

const COLUMNS = ['Collection', 'Handle', 'Products', 'Position'];

function NewButton() {
  return (
    <Button asChild>
      <Link to="/new-collection">
        <PlusIcon data-icon="inline-start" />
        New collection
      </Link>
    </Button>
  );
}

/** Every collection in the storefront's order (position, lowest first). */
export function CollectionsPage() {
  const collections = useCollections();
  return (
    <>
      <PageHeader
        title="Collections"
        description="Groups of products, in the order the shop lists them. Open one to change its texts and the order of its products."
      >
        <NewButton />
      </PageHeader>
      {collections.isPending ? (
        <TableSkeleton columns={COLUMNS} />
      ) : collections.isError ? (
        <ErrorState
          title="Could not load the collections"
          error={collections.error}
          onRetry={() => void collections.refetch()}
        />
      ) : collections.data.length === 0 ? (
        <EmptyState icon={LayersIcon} title="No collections yet" description="The shop has no collections.">
          <NewButton />
        </EmptyState>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <caption className="sr-only">Collections</caption>
            <TableHeader>
              <TableRow>
                <TableHead>Collection</TableHead>
                <TableHead>Handle</TableHead>
                <TableHead className="text-right">Products</TableHead>
                <TableHead className="text-right">Position</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {collections.data.map((collection) => (
                <TableRow key={collection.handle}>
                  <TableCell>
                    <Link
                      to={`/collections/${encodeURIComponent(collection.handle)}`}
                      className="block max-w-64 truncate font-medium underline-offset-4 hover:underline lg:max-w-96"
                    >
                      {collection.title || collection.handle}
                    </Link>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{collection.handle}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(collection.productHandles.length)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(collection.position)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
