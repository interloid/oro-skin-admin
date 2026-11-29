import { Badge } from '@/components/ui/badge';
import { statusLabel } from '@/lib/orders';
import { cn } from '@/lib/utils';

const DOT: Record<string, string> = {
  pending: 'bg-chart-4',
  processing: 'bg-chart-2',
  'in-transit': 'bg-primary',
  delivered: 'bg-success',
  cancelled: 'bg-destructive',
};

/** The order status as text with a coloured dot. The text carries the meaning, the dot only helps. */
export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className="bg-card">
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', DOT[status] ?? 'bg-muted-foreground')} />
      {statusLabel(status)}
    </Badge>
  );
}
