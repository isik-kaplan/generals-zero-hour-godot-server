'use client'

import { Input } from '@/components/base/input'
import { Label } from '@/components/base/label'

import { useFilterParams } from './useFilterParams'

/** One end of a range of days, as the browser's own date picker. */
export function DateFilter({ name, label }: { name: string; label: string }) {
  const { held, show } = useFilterParams()

  return (
    <div className="flex h-9 items-center border border-input bg-card pl-2.5 dark:bg-input/30">
      <Label htmlFor={`filter-${name}`} className="shrink-0 font-normal text-muted-foreground">
        {label}
      </Label>
      <Input
        id={`filter-${name}`}
        type="date"
        className="h-full w-36 border-0 bg-transparent px-2 dark:bg-transparent"
        value={held(name)}
        onChange={(event) => show(name, event.target.value)}
      />
    </div>
  )
}
