'use client'

import type { ReactNode } from 'react'

import { MoreFilters } from './MoreFilters'
import type { FilterSpec } from './filterSpec'

// A listing with more filters than this shows only the first of them, and the rest behind "More filters".
const MOST = 5
const SHOWN = 3

/** A listing's controls from one declaration, most used first: with many, those after `first` are folded away.
 *  `children` for a filter that is not one API parameter, with the parameters it holds as `also`. Its sorting is its
 *  headers', so shows nothing here. */
export function ResourceFilters<Query>({
  specs,
  first = SHOWN,
  also,
  children,
}: {
  specs: FilterSpec<Query>[]
  first?: number
  also?: string[]
  children?: ReactNode
}) {
  const filters = specs.filter((spec) => spec.kind !== 'ordering')
  const shown = filters.length > MOST ? filters.slice(0, first) : filters
  return (
    <MoreFilters shown={shown} folded={filters.slice(shown.length)} also={also}>
      {children}
    </MoreFilters>
  )
}
