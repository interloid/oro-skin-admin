import type { ReactNode } from 'react';

/** Label and value pairs, as a description list. */
export function DetailList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-4 gap-y-2 text-sm">
      {items.map((item) => (
        <div key={item.label} className="contents">
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd className="min-w-0 break-words">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Stands in for a value the API sent as null or empty. */
export function None({ children = 'None' }: { children?: ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>;
}
