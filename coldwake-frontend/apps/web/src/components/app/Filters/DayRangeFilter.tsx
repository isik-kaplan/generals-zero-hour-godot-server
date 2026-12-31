'use client'

import { DayPicker } from '@/components/app/DayPicker'

import { createApi } from '@/lib/apiClients'
import { apiOrigin } from '@/lib/apiOrigin'

import type { Api } from '@coldwake-server/api'

import { useFilterParams } from './useFilterParams'

/** Narrows a listing to a day or some days, held in the address bar as `happened_from` and `happened_until`. */
export function DayRangeFilter({
  daysWithSome,
}: {
  daysWithSome: (api: Api, month: string) => Promise<{ data?: { days: string[] } }>
}) {
  const { held, showAll } = useFilterParams()

  return (
    <DayPicker
      from={held('happened_from')}
      until={held('happened_until')}
      onPick={(happened_from, happened_until) => showAll({ happened_from, happened_until })}
      daysWithSome={async (month) => (await daysWithSome(createApi(apiOrigin()), month)).data?.days ?? []}
    />
  )
}
