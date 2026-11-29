import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/format';
import { pageCount } from '@/lib/paging';

/** "26 to 50 of 132", with buttons to the page before and after. */
export function Pager({
  page,
  pageSize,
  total,
  shown,
  noun,
  busy = false,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  /** Rows on this page */
  shown: number;
  /** What a row is, plural: "orders" */
  noun: string;
  /** The next page is loading */
  busy?: boolean;
  onPage: (page: number) => void;
}) {
  const pages = pageCount(total, pageSize);
  const first = (page - 1) * pageSize + 1;
  const last = first + shown - 1;
  return (
    <nav aria-label={`Pages of ${noun}`} className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground" role="status">
        {shown === 0
          ? `No ${noun} on this page`
          : `${formatNumber(first)} to ${formatNumber(last)} of ${formatNumber(total)} ${noun}`}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1 || busy}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeftIcon data-icon="inline-start" aria-hidden="true" />
          Previous
        </Button>
        <span className="text-sm text-muted-foreground tabular-nums">
          Page {formatNumber(Math.min(page, pages))} of {formatNumber(pages)}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= pages || busy}
          onClick={() => onPage(page + 1)}
        >
          Next
          <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
