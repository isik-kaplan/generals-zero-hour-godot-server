/** How many of each, as columns side by side: a list, so it reads without them. */
export function ColumnChart({ label, columns }: { label: string; columns: { name: string; count: number }[] }) {
  const most = Math.max(1, ...columns.map(({ count }) => count))
  return (
    <ol aria-label={label} className="flex h-64 items-stretch gap-1 px-4 pt-4 pb-3 text-center text-2xs tabular-nums">
      {columns.map(({ name, count }) => (
        <li key={name} className="flex min-w-0 grow basis-0 flex-col justify-end gap-1">
          <span className="order-3 text-muted-foreground">{name}</span>
          <span className="order-1">{count}</span>
          <span
            aria-hidden
            className="order-2 bg-foreground/60"
            // The numbers above and beneath take their part of the height.
            style={{ height: `calc((100% - 2.5rem) * ${count / most})` }}
          />
        </li>
      ))}
    </ol>
  )
}
