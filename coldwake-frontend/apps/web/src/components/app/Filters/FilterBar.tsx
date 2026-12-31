import type { ReactNode } from 'react'

// The row every filtered screen puts its controls in; on a phone, two beside each other.
export function FilterBar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 max-sm:grid max-sm:grid-cols-2 max-sm:*:min-w-0">{children}</div>
  )
}
