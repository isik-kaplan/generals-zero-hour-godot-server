import Link from 'next/link'

import type { Translate } from '@/i18n/config'

import type { ApiType } from '@coldwake-server/api'

// The game names one by its skill, and `numberedPlayers` adds the number: Hard computer 2.
function computerName(name: string, t: Translate): string {
  const [, skill, number = ''] = /^(\w+) computer( \d+)?$/i.exec(name) ?? []
  return (skill ? t('matches:computerSkill', { skill: skill.toLowerCase() }) : t('matches:computer')) + number
}

/** Who sat in a seat, in words. Whoever wasn't signed in says so beside a name anybody may take. */
export function playerName(player: ApiType<'MatchPlayer'>, t: Translate): string {
  if (player.username) return player.username
  if (player.user) return t('matches:deletedPlayer')
  return player.computer ? computerName(player.name, t) : t('matches:guest', { name: player.name })
}

/** The same, leading to the page of somebody who has one. */
export function PlayerName({ player, t }: { player: ApiType<'MatchPlayer'>; t: Translate }) {
  if (!player.username) return playerName(player, t)
  return (
    <Link
      href={`/players/${player.user}`}
      className="text-primary-ink underline-offset-4 hover:underline focus-visible:underline"
    >
      {player.username}
    </Link>
  )
}
