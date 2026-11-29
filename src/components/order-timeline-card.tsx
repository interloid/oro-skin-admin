import {
  BanIcon,
  HashIcon,
  MessageSquareTextIcon,
  PackageCheckIcon,
  PackageOpenIcon,
  ShoppingBagIcon,
  TruckIcon,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { toast } from 'sonner';
import { None } from '@/components/detail-list';
import { SaveError } from '@/components/save-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { useAddOrderEvent } from '@/hooks/use-orders';
import { formatDateTime, formatExactDateTime } from '@/lib/format';
import { errorMessage } from '@/lib/http';
import {
  checkNote,
  EMPTY_NOTE,
  isNoteDirty,
  limitCounter,
  MAX_ORDER_EVENTS,
  NOTE_DETAIL_MAX,
  NOTE_LOCATION_MAX,
  NOTE_TITLE_MAX,
  sortEvents,
  type NoteForm,
} from '@/lib/order-events';
import type { Order, OrderEvent } from '@/lib/schemas';
import { cn } from '@/lib/utils';

/** The marker of each type the API writes today. A type that is not here gets a plain dot. */
const MARKERS: Record<string, { icon: LucideIcon; label: string; className?: string }> = {
  placed: { icon: ShoppingBagIcon, label: 'Placed' },
  processing: { icon: PackageOpenIcon, label: 'Being prepared' },
  'in-transit': { icon: TruckIcon, label: 'Shipped' },
  delivered: { icon: PackageCheckIcon, label: 'Delivered', className: 'text-success' },
  cancelled: { icon: BanIcon, label: 'Cancelled', className: 'text-destructive' },
  tracking: { icon: HashIcon, label: 'Tracking number' },
  note: { icon: MessageSquareTextIcon, label: 'Note' },
};

function TimelineEvent({ event, last }: { event: OrderEvent; last: boolean }) {
  const marker = MARKERS[event.type];
  const Icon = marker?.icon;
  return (
    <li className="relative flex gap-3 pb-5 last:pb-0" data-event-type={event.type}>
      {!last && <span aria-hidden="true" className="absolute top-7 bottom-0 left-3.5 w-px -translate-x-1/2 bg-border" />}
      <span
        className={cn(
          'flex size-7 shrink-0 items-center justify-center rounded-full border bg-card text-muted-foreground',
          marker?.className,
        )}
      >
        {Icon ? (
          <Icon aria-hidden="true" className="size-3.5" />
        ) : (
          <span aria-hidden="true" className="size-1.5 rounded-full bg-muted-foreground" />
        )}
        {marker && <span className="sr-only">{marker.label}: </span>}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-1 text-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
          <span className="font-medium break-words">{event.title}</span>
          <time
            dateTime={event.happenedAt}
            title={formatExactDateTime(event.happenedAt)}
            className="text-xs text-muted-foreground tabular-nums"
          >
            {formatDateTime(event.happenedAt)}
          </time>
        </div>
        {event.detail && (
          <p
            className={cn(
              'break-words whitespace-pre-wrap text-muted-foreground',
              event.type === 'tracking' && 'font-mono text-xs',
            )}
          >
            {event.detail}
          </p>
        )}
        {event.location && (
          <p className="text-xs break-words text-muted-foreground">
            <span className="sr-only">Location: </span>
            {event.location}
          </p>
        )}
      </div>
    </li>
  );
}

/**
 * The order's timeline, oldest first as the customer sees it, and a form that adds a note to it
 * (`POST /admin/orders/:id/events`). Status and tracking steps are written by the API when the order
 * is saved in "Update the order". A note cannot be changed or removed afterwards.
 */
export function OrderTimelineCard({
  order,
  onDirtyChange,
}: {
  order: Order;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [version, setVersion] = useState(0);
  const events = sortEvents(order.events);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Timeline</h2>
        </CardTitle>
        <CardDescription>
          What the customer sees on the order page and the track-order page, oldest first.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {events.length === 0 ? (
          <None>No events yet. This order has no timeline: add a note below to start one.</None>
        ) : (
          <ol aria-label="Order timeline" className="flex flex-col">
            {events.map((event, index) => (
              <TimelineEvent key={event.id} event={event} last={index === events.length - 1} />
            ))}
          </ol>
        )}
        <Separator />
        <NoteFormSection
          key={version}
          order={order}
          onDirtyChange={onDirtyChange}
          onSaved={() => setVersion((current) => current + 1)}
        />
      </CardContent>
    </Card>
  );
}

function NoteFormSection({
  order,
  onDirtyChange,
  onSaved,
}: {
  order: Order;
  onDirtyChange: (dirty: boolean) => void;
  onSaved: () => void;
}) {
  const id = useId();
  const add = useAddOrderEvent(order.id);
  const [form, setForm] = useState<NoteForm>(EMPTY_NOTE);
  /** Set when the time turns out to be in the future at the moment the form is sent */
  const [timeError, setTimeError] = useState<string>();

  const dirty = isNoteDirty(form);
  const check = checkNote(form, { placedAt: order.createdAt });
  const errors = { ...check.errors };
  // An empty title is only a mistake once something else is typed
  if (!dirty) delete errors.title;
  if (!errors.happenedAt && timeError) errors.happenedAt = timeError;
  const full = order.events.length >= MAX_ORDER_EVENTS;
  const titleCounter = limitCounter(form.title.length, NOTE_TITLE_MAX);
  const detailCounter = limitCounter(form.detail.length, NOTE_DETAIL_MAX);

  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  function set(field: keyof NoteForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    if (field === 'happenedAt') setTimeError(undefined);
  }

  function submit() {
    if (add.isPending || full) return;
    const ready = checkNote(form, { placedAt: order.createdAt, now: new Date() });
    if (!ready.body) {
      setTimeError(ready.errors.happenedAt);
      return;
    }
    add.mutate(ready.body, {
      onSuccess: () => {
        toast.success(`Note added to the timeline of order ${order.id}.`);
        onSaved();
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  }

  return (
    <form
      aria-labelledby={`${id}-heading`}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <FieldGroup>
        <div className="flex flex-col gap-1">
          <h3 id={`${id}-heading`} className="text-sm font-medium">
            Add a note
          </h3>
          <p className="text-sm text-muted-foreground">
            For example "Held at customs". The customer sees it, and it cannot be changed or removed
            afterwards. The status of the order stays as it is.
          </p>
        </div>
        <Field data-invalid={errors.title ? true : undefined}>
          <FieldLabel htmlFor={`${id}-title`}>Title</FieldLabel>
          <Input
            id={`${id}-title`}
            value={form.title}
            maxLength={NOTE_TITLE_MAX}
            required
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={titleCounter ? `${id}-title-count` : undefined}
            onChange={(event) => set('title', event.target.value)}
          />
          {titleCounter && (
            <FieldDescription id={`${id}-title-count`} className="tabular-nums" aria-live="polite">
              {titleCounter} characters
            </FieldDescription>
          )}
          {errors.title && <FieldError>{errors.title}</FieldError>}
        </Field>
        <Field data-invalid={errors.detail ? true : undefined}>
          <FieldLabel htmlFor={`${id}-detail`}>Detail (optional)</FieldLabel>
          <Textarea
            id={`${id}-detail`}
            rows={3}
            value={form.detail}
            maxLength={NOTE_DETAIL_MAX}
            aria-invalid={errors.detail ? true : undefined}
            aria-describedby={detailCounter ? `${id}-detail-count` : undefined}
            onChange={(event) => set('detail', event.target.value)}
          />
          {detailCounter && (
            <FieldDescription id={`${id}-detail-count`} className="tabular-nums" aria-live="polite">
              {detailCounter} characters
            </FieldDescription>
          )}
          {errors.detail && <FieldError>{errors.detail}</FieldError>}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={errors.location ? true : undefined}>
            <FieldLabel htmlFor={`${id}-location`}>Location (optional)</FieldLabel>
            <Input
              id={`${id}-location`}
              value={form.location}
              maxLength={NOTE_LOCATION_MAX}
              aria-invalid={errors.location ? true : undefined}
              onChange={(event) => set('location', event.target.value)}
            />
            {errors.location && <FieldError>{errors.location}</FieldError>}
          </Field>
          <Field data-invalid={errors.happenedAt ? true : undefined}>
            <FieldLabel htmlFor={`${id}-when`}>Happened at (optional)</FieldLabel>
            <Input
              id={`${id}-when`}
              type="datetime-local"
              value={form.happenedAt}
              aria-invalid={errors.happenedAt ? true : undefined}
              aria-describedby={`${id}-when-hint`}
              onChange={(event) => set('happenedAt', event.target.value)}
            />
            <FieldDescription id={`${id}-when-hint`}>
              In your local time. Leave empty for now.
            </FieldDescription>
            {errors.happenedAt && <FieldError>{errors.happenedAt}</FieldError>}
          </Field>
        </div>
        {full && (
          <p className="text-sm text-muted-foreground">
            This order has {MAX_ORDER_EVENTS} events, the most an order can have. No note can be added.
          </p>
        )}
        <SaveError title="The note was not added" error={add.error} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!dirty || check.body === null || add.isPending || full}>
            {add.isPending && <Spinner data-icon="inline-start" />}
            Add the note
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!dirty || add.isPending}
            onClick={() => {
              setForm(EMPTY_NOTE);
              setTimeError(undefined);
              add.reset();
            }}
          >
            Clear
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
