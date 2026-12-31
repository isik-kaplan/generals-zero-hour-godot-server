'use client'

import { DayRangeFilter } from '@/components/app/Filters/DayRangeFilter'
import { ResourceFilters } from '@/components/app/Filters/ResourceFilters'
import type { FilterSpec } from '@/components/app/Filters/filterSpec'

import { useTimeZone } from '@/lib/TimeZoneContext'
import type { MatchesQuery } from '@/lib/matchFilters'
import type { RemoteOption } from '@/lib/useRemoteOptions'

import { PlayersFilter } from './PlayersFilter'

/** The ways to narrow a list of matches, all of them in the address; without `players` there is none by player. */
export function MatchFilters({ specs, players }: { specs: FilterSpec<MatchesQuery>[]; players?: RemoteOption[] }) {
  const timeZone = useTimeZone()
  return (
    <ResourceFilters
      specs={specs}
      // What somebody looks for most; result, length, rating and computers after them.
      first={specs.findIndex(({ name }) => name === 'watchable') + 1}
      also={['happened_from', 'happened_until', ...(players ? ['player', 'player_match'] : [])]}
    >
      {players && <PlayersFilter chosen={players} />}
      <DayRangeFilter daysWithSome={(api, month) => api.matchDays(month, timeZone)} />
    </ResourceFilters>
  )
}
