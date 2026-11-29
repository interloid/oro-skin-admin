import { Badge } from '@/components/ui/badge';
import { statusLabel } from '@/lib/orders';
import { paymentLabel } from '@/lib/payment';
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

const PAYMENT_DOT: Record<string, string> = {
  awaiting: 'bg-chart-4',
  paid: 'bg-success',
  expired: 'bg-destructive',
  refunded: 'bg-chart-2',
};

/**
 * The payment of an order, drawn like the status. An order that takes no payment (`none`, the demo
 * checkout and the seeded orders) shows plain muted text instead of a badge, so the badges stand out.
 */
export function PaymentBadge({ paymentStatus }: { paymentStatus: string }) {
  if (paymentStatus === 'none')
    return <span className="text-sm text-muted-foreground">{paymentLabel(paymentStatus)}</span>;
  return (
    <Badge variant="outline" className="bg-card">
      <span
        aria-hidden="true"
        className={cn('size-1.5 rounded-full', PAYMENT_DOT[paymentStatus] ?? 'bg-muted-foreground')}
      />
      {paymentLabel(paymentStatus)}
    </Badge>
  );
}
