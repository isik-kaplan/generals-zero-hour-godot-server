'use client'

import { useClientTranslation } from '@/i18n/client'

import { AllOfThem, FilterMenu } from './FilterMenu'
import type { FilterOption, ManyWords } from './filterSpec'
import { useFilterParams } from './useFilterParams'

/** A filter on several values at once, any or all of them; with `presence`, also on having none, or whichever. */
export function ManyFilter({
  name,
  match,
  presence,
  label,
  anyLabel,
  words = {},
  options,
}: {
  /** The query parameter holding the values, repeated once for each. */
  name: string
  /** The one saying `all`: any of them otherwise, and without it always. */
  match?: string
  /** The yes-or-no one saying whether there is a value at all. */
  presence?: string
  label: string
  anyLabel: string
  words?: ManyWords
  options: FilterOption[]
}) {
  const { t } = useClientTranslation(['auth'])
  const { held, heldAll, showAll } = useFilterParams()

  const asked = heldAll(name)
  const ticked = options.filter((option) => asked.includes(option.value))
  const all = !!match && ticked.length > 1 && held(match) === 'all'
  // Named so that no value is one of them.
  const presences = [
    { value: ' false', label: words.none },
    { value: ' true', label: words.some },
  ].filter((each): each is FilterOption => !!presence && !!each.label)
  const present = presences.filter(({ value }) => ticked.length === 0 && value.trim() === held(presence!))

  const show = (values: FilterOption[], has = '', matching = all) =>
    showAll({
      [name]: values.map(({ value }) => value),
      ...(match ? { [match]: matching && values.length > 1 ? 'all' : '' } : {}),
      ...(presence ? { [presence]: has } : {}),
    })

  function toggle(option: FilterOption) {
    if (presences.includes(option)) show([], present.includes(option) ? '' : option.value.trim())
    else show(options.filter((each) => ticked.includes(each) !== (each === option)))
  }

  return (
    <FilterMenu
      id={`filter-${name}`}
      label={label}
      anyLabel={anyLabel}
      options={[...presences, ...options]}
      chosen={ticked.length > 0 ? ticked : present}
      several
      onToggle={toggle}
      onClear={() => show([])}
    >
      {match && ticked.length > 1 && (
        <AllOfThem on={all} label={t('auth:filterMatchAll')} onChange={(on) => show(ticked, '', on)} />
      )}
    </FilterMenu>
  )
}
