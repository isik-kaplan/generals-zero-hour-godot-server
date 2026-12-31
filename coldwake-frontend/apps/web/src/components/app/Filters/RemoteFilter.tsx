'use client'

import { createApi } from '@/lib/apiClients'
import { apiOrigin } from '@/lib/apiOrigin'
import { personLabel } from '@/lib/names'
import { type RemotePage, pageOf } from '@/lib/useRemoteOptions'

import { FilterMenu } from './FilterMenu'
import { LISTING_PAGE_SIZE, type RemoteSource } from './filterSpec'
import { useFilterParams } from './useFilterParams'

/** How each source is searched, one page at a time. */
export const REMOTE_SOURCES: Record<RemoteSource, (term: string, page: number) => Promise<RemotePage>> = {
  people: searchPeople,
  groups: searchGroups,
  labels: searchLabels,
  players: searchPlayers,
}

async function searchPlayers(term: string, page: number) {
  const { data } = await createApi(apiOrigin()).players({
    search: term || undefined,
    page,
    page_size: LISTING_PAGE_SIZE,
  })
  return pageOf(data, page, (player) => ({ value: player.id, label: player.username }))
}

async function searchLabels(term: string, page: number) {
  const { data } = await createApi(apiOrigin()).labels({
    search: term || undefined,
    page,
    page_size: LISTING_PAGE_SIZE,
  })
  return pageOf(data, page, (label) => ({ value: label.id, label: label.name }))
}

async function searchGroups(term: string, page: number) {
  const { data } = await createApi(apiOrigin()).groups({
    search: term || undefined,
    page,
    page_size: LISTING_PAGE_SIZE,
  })
  return pageOf(data, page, (group) => ({ value: group.id, label: group.name }))
}

async function searchPeople(term: string, page: number) {
  const { data } = await createApi(apiOrigin()).users({ search: term || undefined, page, page_size: LISTING_PAGE_SIZE })
  return pageOf(data, page, (person) => ({ value: person.id, label: personLabel(person) }))
}

/** A filter on one row, picked by searching the server for it. */
export function RemoteFilter({
  name,
  label,
  anyLabel,
  source,
  valueLabel,
}: {
  name: string
  label: string
  anyLabel: string
  source: RemoteSource
  valueLabel?: string
}) {
  const { held, show } = useFilterParams()
  const holds = held(name)

  return (
    <FilterMenu
      id={`filter-${name}`}
      label={label}
      anyLabel={anyLabel}
      search={REMOTE_SOURCES[source]}
      chosen={holds ? [{ value: holds, label: valueLabel ?? holds }] : []}
      onToggle={({ value }) => show(name, value === holds ? '' : value)}
      onClear={() => show(name, '')}
    />
  )
}
