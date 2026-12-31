import type React from 'react'

import { cn } from '@/lib/utils'

/** What a place with nothing in it says, in the middle of it. */
export function EmptyState({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex justify-center px-4 py-10', className)}>
      <p className="max-w-prose text-center text-sm text-muted-foreground">{children}</p>
    </div>
  )
}
