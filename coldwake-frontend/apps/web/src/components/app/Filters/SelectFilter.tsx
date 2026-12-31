'use client'

import { FilterMenu } from './FilterMenu'
import type { FilterOption } from './filterSpec'
import { useFilterParams } from './useFilterParams'

/** A filter on one of a few values, chosen again to take it off. */
export function SelectFilter({
  name,
  label,
  anyLabel,
  options,
}: {
  /** The query parameter this control owns. */
  name: string
  label: string
  anyLabel: string
  options: FilterOption[]
}) {
  const { held, show } = useFilterParams()
  const holds = held(name)

  return (
    <FilterMenu
      id={`filter-${name}`}
      label={label}
      anyLabel={anyLabel}
      options={options}
      chosen={options.filter(({ value }) => value === holds)}
      onToggle={({ value }) => show(name, value === holds ? '' : value)}
      onClear={() => show(name, '')}
    />
  )
}
