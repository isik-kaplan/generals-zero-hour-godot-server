import type React from 'react'

/** A few figures side by side, each under its name. */
export function Figures({ figures }: { figures: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-2 max-sm:*:last:odd:col-span-2 border-t border-l border-border bg-card sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
      {figures.map(({ label, value }) => (
        <div key={label} className="flex flex-col-reverse justify-end gap-1 border-r border-b border-border p-4">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="font-heading text-3xl leading-none font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
