import { HistoryIcon } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { Pager } from '@/components/pager';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAuditLog } from '@/hooks/use-audit';
import { useListParams } from '@/hooks/use-list-params';
import { auditActionLabel, auditTargetLabel, auditTargetPath, auditValue } from '@/lib/audit';
import { formatDateTime } from '@/lib/format';
import type { AuditEntry } from '@/lib/schemas';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 25;
const COLUMNS = ['When', 'Who', 'Action', 'Target', 'Changes'];

function Target({ entry }: { entry: AuditEntry }) {
  const path = auditTargetPath(entry.targetType, entry.targetId, entry.action);
  return (
    <>
      <div className="text-xs text-muted-foreground">{auditTargetLabel(entry.targetType)}</div>
      {path ? (
        <Link to={path} className="font-medium break-all underline-offset-4 hover:underline">
          {entry.targetId}
        </Link>
      ) : (
        <span className="font-medium break-all">{entry.targetId}</span>
      )}
    </>
  );
}

function Changes({ entry }: { entry: AuditEntry }) {
  const fields = Object.entries(entry.changes);
  if (fields.length === 0) return <span className="text-muted-foreground">No fields recorded</span>;
  return (
    <ul className="flex flex-col gap-1">
      {fields.map(([field, change]) => (
        <li key={field} className="break-words">
          <span className="font-medium">{field}</span>
          {change.from === '(changed)' && change.to === '(changed)' ? (
            <span className="text-muted-foreground"> changed</span>
          ) : (
            <>
              {': '}
              <span className="text-muted-foreground">{auditValue(change.from)}</span>
              <span aria-hidden="true"> → </span>
              <span className="sr-only"> to </span>
              <span>{auditValue(change.to)}</span>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

export function AuditLogPage() {
  const list = useListParams();
  const log = useAuditLog({ page: list.page, pageSize: PAGE_SIZE });
  return (
    <>
      <PageHeader
        title="Audit log"
        description="Every change made in this portal, newest first: who, when, and each field before and after. Long texts and whole objects are only marked as changed."
      />
      {log.isPending ? (
        <TableSkeleton columns={COLUMNS} />
      ) : log.isError ? (
        <ErrorState title="Could not load the audit log" error={log.error} onRetry={() => void log.refetch()} />
      ) : log.data.total === 0 ? (
        <EmptyState
          icon={HistoryIcon}
          title="No changes yet"
          description="A line appears here each time an order, a product, a collection, an article, a page or the site settings is created, changed or deleted."
        />
      ) : (
        <>
          {log.data.items.length === 0 ? (
            <EmptyState
              icon={HistoryIcon}
              title="This page is empty"
              description="There are fewer entries than this page number needs."
            >
              <Button variant="outline" size="sm" onClick={() => list.setPage(1)}>
                Go to the first page
              </Button>
            </EmptyState>
          ) : (
            <div
              className={cn('rounded-lg border bg-card transition-opacity', log.isPlaceholderData && 'opacity-60')}
              aria-busy={log.isPlaceholderData}
            >
              <Table>
                <caption className="sr-only">Audit log</caption>
                <TableHeader>
                  <TableRow>
                    {COLUMNS.map((column) => (
                      <TableHead key={column}>{column}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {log.data.items.map((entry) => (
                    <TableRow key={entry.id} className="align-top">
                      <TableCell className="text-muted-foreground">{formatDateTime(entry.createdAt)}</TableCell>
                      <TableCell className="max-w-48 truncate" title={entry.userEmail}>
                        {entry.userEmail}
                      </TableCell>
                      <TableCell>{auditActionLabel(entry.action)}</TableCell>
                      <TableCell className="max-w-56 whitespace-normal">
                        <Target entry={entry} />
                      </TableCell>
                      <TableCell className="max-w-md min-w-64 whitespace-normal">
                        <Changes entry={entry} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <Pager
            page={log.data.page}
            pageSize={log.data.pageSize}
            total={log.data.total}
            shown={log.data.items.length}
            noun="entries"
            busy={log.isPlaceholderData}
            onPage={list.setPage}
          />
        </>
      )}
    </>
  );
}
