'use client'

import { useState } from 'react'

import { AllOfThem, FilterMenu } from '@/components/app/Filters/FilterMenu'
import { REMOTE_SOURCES } from '@/components/app/Filters/RemoteFilter'
import { useFilterParams } from '@/components/app/Filters/useFilterParams'

import { useClientTranslation } from '@/i18n/client'
import type { RemoteOption } from '@/lib/useRemoteOptions'

/** Narrows a list of matches to some players': any of theirs, or those they all were in. `chosen` names those the
 *  address holds. */
export function PlayersFilter({ chosen }: { chosen: RemoteOption[] }) {
  const { t } = useClientTranslation(['matches'])
  const { held, heldAll, show, showAll } = useFilterParams()
  // Names of those picked here, before the page that names them has come.
  const [picked, setPicked] = useState<RemoteOption[]>([])
  const players = heldAll('player').flatMap((id) => [...chosen, ...picked].find(({ value }) => value === id) ?? [])

  function toggle(player: RemoteOption) {
    const without = players.filter(({ value }) => value !== player.value)
    const next = without.length < players.length ? without : [...players, player]
    setPicked(next)
    showAll({
      player: next.map(({ value }) => value),
      // Two at once are asked for to see how they met.
      player_match: players.length > 1 ? held('player_match') : 'all',
    })
  }

  return (
    <FilterMenu
      label={t('matches:filterPlayers')}
      anyLabel={t('matches:filterAny')}
      search={REMOTE_SOURCES.players}
      chosen={players}
      several
      onToggle={toggle}
      onClear={() => showAll({ player: '', player_match: '' })}
    >
      {players.length > 1 && (
        <AllOfThem
          on={held('player_match') === 'all'}
          label={t('matches:filterPlayersTogether')}
          onChange={(on) => show('player_match', on ? 'all' : '')}
        />
      )}
    </FilterMenu>
  )
}
