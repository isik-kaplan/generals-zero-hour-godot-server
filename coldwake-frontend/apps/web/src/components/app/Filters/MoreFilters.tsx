'use client'

import { type ReactNode, useState } from 'react'

import { ChevronDown } from 'lucide-react'

import { Button } from '@/components/base/button'

import { useClientTranslation } from '@/i18n/client'
import { cn } from '@/lib/utils'

import { FilterBar } from './FilterBar'
import { FilterControl } from './FilterControl'
import { type FilterSpec, narrowed as narrows } from './filterSpec'
import { useFilterParams } from './useFilterParams'

/** The query parameters one filter owns. */
function paramsOf<Query>(spec: FilterSpec<Query>): string[] {
  return (spec.kind === 'many' ? [spec.name, spec.match, spec.presence] : [spec.name]).filter(
    (name) => name !== undefined
  )
}

/** A filter row whose later filters, `folded`, are shown when asked for. Each that narrows is in the row all the same,
 *  so none narrows the listing unseen. */
export function MoreFilters<Query>({
  shown,
  folded,
  also = [],
  children,
}: {
  shown: FilterSpec<Query>[]
  folded: FilterSpec<Query>[]
  /** The parameters of what `children` hold. */
  also?: string[]
  children?: ReactNode
}) {
  const { t } = useClientTranslation(['auth'])
  const { heldAll, showAll } = useFilterParams()
  const [open, setOpen] = useState(false)

  const isOn = (spec: FilterSpec<Query>) => {
    const asked = paramsOf(spec).map((name) => {
      const held = heldAll(name)
      return [name, held.length > 1 ? held : held[0]] as const
    })
    return narrows([spec], Object.fromEntries(asked))
  }
  const all = [...shown, ...folded]
  const narrowed = all.some(isOn) || also.some((name) => heldAll(name).length > 0)

  return (
    <FilterBar>
      {shown.map((spec) => (
        <FilterControl key={spec.name} spec={spec} />
      ))}
      {children}
      {folded
        .filter((spec) => open || isOn(spec))
        .map((spec) => (
          <FilterControl key={spec.name} spec={spec} />
        ))}
      {folded.length > 0 && (
        <Button variant="outline" className="h-9 font-normal" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? t('auth:filtersFewer') : t('auth:filtersMore')}
          <ChevronDown aria-hidden className={cn('size-4', open && 'rotate-180')} />
        </Button>
      )}
      {narrowed && (
        <Button
          variant="link"
          className="h-9 px-1"
          onClick={() => showAll(Object.fromEntries([...all.flatMap(paramsOf), ...also].map((name) => [name, ''])))}
        >
          {t('auth:filtersClear')}
        </Button>
      )}
    </FilterBar>
  )
}
