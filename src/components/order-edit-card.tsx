import { useEffect, useId, useState } from 'react';
import { toast } from 'sonner';
import { SaveError } from '@/components/save-error';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { useUpdateOrder } from '@/hooks/use-orders';
import type { OrderChanges } from '@/lib/api';
import { errorMessage } from '@/lib/http';
import { isFinalStatus, nextStatuses } from '@/lib/order-status';
import { statusLabel } from '@/lib/orders';
import { orderEditLock } from '@/lib/payment';
import type { Order } from '@/lib/schemas';

const TRACKING_MAX = 64;

/**
 * Changes an order: the status (only the moves the API allows are offered), the tracking number and
 * the expected delivery day. Only the fields that differ are sent. The form starts again from the
 * API's answer after every save.
 */
export function OrderEditCard({
  order,
  onDirtyChange,
}: {
  order: Order;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [version, setVersion] = useState(0);
  return (
    <OrderEditForm
      key={version}
      order={order}
      onDirtyChange={onDirtyChange}
      onSaved={() => setVersion((current) => current + 1)}
    />
  );
}

function OrderEditForm({
  order,
  onDirtyChange,
  onSaved,
}: {
  order: Order;
  onDirtyChange: (dirty: boolean) => void;
  onSaved: () => void;
}) {
  const id = useId();
  const update = useUpdateOrder(order.id);
  const [status, setStatus] = useState(order.status);
  const [tracking, setTracking] = useState(order.trackingNumber ?? '');
  const [delivery, setDelivery] = useState(order.estimatedDelivery ?? '');
  const [confirmCancel, setConfirmCancel] = useState(false);

  // An unpaid order keeps its status and tracking number (the API answers 409); the delivery day can change
  const lock = orderEditLock(order.paymentStatus);
  const changes: OrderChanges = {};
  // Locked fields are never sent, even if the order became unpaid while the form was open
  if (!lock.locked && status !== order.status) changes.status = status;
  if (!lock.locked && tracking.trim() !== (order.trackingNumber ?? ''))
    changes.trackingNumber = tracking.trim() || null;
  if (delivery !== (order.estimatedDelivery ?? '')) changes.estimatedDelivery = delivery || null;
  const dirty = Object.keys(changes).length > 0;

  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  const moves = nextStatuses(order.status);
  const final = isFinalStatus(order.status);
  const statusOff = lock.locked || final || moves.length === 0;
  const cancelling = changes.status === 'cancelled';

  function save() {
    update.mutate(changes, {
      onSuccess: (saved) => {
        toast.success(
          changes.status
            ? `Order ${saved.id} is now ${statusLabel(saved.status).toLowerCase()}.`
            : `Order ${saved.id} saved.`,
        );
        onSaved();
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Update the order</h2>
        </CardTitle>
        <CardDescription id={lock.locked ? `${id}-lock` : undefined}>
          {lock.reason ??
            (final
              ? `A ${statusLabel(order.status).toLowerCase()} order keeps its status. Tracking and the delivery day can still change.`
              : 'An order only moves forward. Steps may be skipped.')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          id={`${id}-form`}
          onSubmit={(event) => {
            event.preventDefault();
            if (!dirty || update.isPending) return;
            if (cancelling) setConfirmCancel(true);
            else save();
          }}
        >
          <FieldGroup>
            <Field data-disabled={statusOff || undefined}>
              <FieldLabel htmlFor={`${id}-status`}>Status</FieldLabel>
              <Select value={status} onValueChange={setStatus} disabled={statusOff}>
                <SelectTrigger
                  id={`${id}-status`}
                  className="w-full"
                  aria-describedby={lock.locked ? `${id}-lock` : undefined}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={order.status}>{statusLabel(order.status)} (now)</SelectItem>
                    {moves.map((value) => (
                      <SelectItem key={value} value={value}>
                        {statusLabel(value)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {cancelling && (
                <FieldDescription>
                  Cancelling cannot be undone. The stock of the items goes back on sale.
                </FieldDescription>
              )}
              {changes.status === 'delivered' && (
                <FieldDescription>Delivered cannot be undone. The delivery time is set to now.</FieldDescription>
              )}
            </Field>
            <Field data-disabled={lock.locked || undefined}>
              <FieldLabel htmlFor={`${id}-tracking`}>Tracking number</FieldLabel>
              <Input
                id={`${id}-tracking`}
                value={tracking}
                disabled={lock.locked}
                aria-describedby={lock.locked ? `${id}-lock` : undefined}
                maxLength={TRACKING_MAX}
                autoComplete="off"
                spellCheck={false}
                className="font-mono"
                onChange={(event) => setTracking(event.target.value)}
              />
              <FieldDescription>Up to {TRACKING_MAX} characters. Leave empty for none.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-delivery`}>Expected delivery</FieldLabel>
              <Input
                id={`${id}-delivery`}
                type="date"
                value={delivery}
                onChange={(event) => setDelivery(event.target.value)}
              />
              <FieldDescription>Clear the date for none.</FieldDescription>
            </Field>
            <SaveError title="The order was not saved" error={update.error} />
          </FieldGroup>
        </form>
      </CardContent>
      <CardFooter className="gap-2">
        <Button type="submit" form={`${id}-form`} disabled={!dirty || update.isPending}>
          {update.isPending && <Spinner data-icon="inline-start" />}
          {cancelling ? 'Cancel the order' : 'Save changes'}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={!dirty || update.isPending}
          onClick={() => {
            setStatus(order.status);
            setTracking(order.trackingNumber ?? '');
            setDelivery(order.estimatedDelivery ?? '');
            update.reset();
          }}
        >
          Undo changes
        </Button>
      </CardFooter>

      <AlertDialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel order {order.id}?</AlertDialogTitle>
            <AlertDialogDescription>
              The order is cancelled for good: a cancelled order cannot be opened again. The stock of
              its items is returned to the products and goes back on sale. No money is refunded by this.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep the order</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={save}>
              Cancel the order
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
