import type { Translate } from '@/i18n/config'

import type { ApiType } from '@coldwake-server/api'

type Match = ApiType<'Match'>

/** Where the game itself is downloaded. */
export const DOWNLOAD_PAGE = 'https://github.com/isik-kaplan/generals-zero-hour-godot/releases/latest'

/** What a list of matches leaves out: only a match's own page shows it, and it is long. */
export const UNLISTED = ['statistics', 'replay']

export const TURNS_A_SECOND = 30

/** How long a match went, as 9:05 or 1:02:03. */
export function matchLength(turns: number): string {
  const seconds = Math.floor(turns / TURNS_A_SECOND)
  const two = (value: number) => String(value).padStart(2, '0')
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const rest = two(seconds % 60)
  return hours ? `${hours}:${two(minutes % 60)}:${rest}` : `${minutes}:${rest}`
}

const spaced = (name: string) => name.replace(/([a-z])([A-Z])/g, '$1 $2')

/** The game's own word for a power, readable: SCIENCE_CashBounty1 is Cash Bounty. */
export function powerName(name: string): string {
  return spaced(name.replace(/^SCIENCE_/, '').replace(/\d+$/, ''))
}

/** The game's own word for a faction, readable: AmericaAirForceGeneral is USA Air Force. */
export function factionName(name: string): string {
  return spaced(
    name
      .replace(/General$/, '')
      .replace('SuperWeapon', 'Superweapon')
      .replace(/^America/, 'USA')
      .replace(/^(USA|GLA)(?=[A-Z])/, '$1 ')
  )
}

/** How many stood against how many, in words: ffa4 is a free for all of four. */
export function formatName(format: string, t: Translate): string {
  const alone = /^ffa(\d+)$/.exec(format)
  return alone ? t('matches:freeForAll', { players: alone[1] }) : format
}

/** Where a map's page is. */
export const mapPath = (map: string) => `/maps/${encodeURIComponent(map.toLowerCase())}`

/** The players of a match, computers of the same name told apart by a number each, in the order of their seats. */
export function numberedPlayers(players: Match['players']): Match['players'] {
  return players.map((player) => {
    const alike = players.filter(({ computer, name }) => computer && name === player.name)
    if (!player.computer || alike.length < 2) return player
    return { ...player, name: `${player.name} ${alike.filter(({ seat }) => seat <= player.seat).length}` }
  })
}

/** The side a faction fights for, or null for one this site doesn't know. */
export function sideOf(faction: string): 'usa' | 'china' | 'gla' | null {
  const side = /^(America|USA|China|GLA)/.exec(faction)?.[1]
  return side ? ({ America: 'usa', USA: 'usa', China: 'china', GLA: 'gla' } as const)[side]! : null
}

/** A match's players by team, in the order of their seats. */
export function teamsOf(players: Match['players']): Match['players'][] {
  const seated = [...players].sort((a, b) => a.seat - b.seat)
  return [...new Set(seated.map(({ team }) => team))].map((team) => seated.filter((player) => player.team === team))
}

/** The season a day belongs to, as the backend's apps/matches/seasons.py names it. */
export function seasonOf(day: Date): string {
  return `${day.getUTCFullYear()}-Q${Math.floor(day.getUTCMonth() / 3) + 1}`
}

/** How a match ended for one side, or null where nobody won it or the reports disagree. */
export function endedFor(match: Pick<Match, 'winning_team'>, team: number): 'won' | 'lost' | null {
  if (match.winning_team === null) return null
  return match.winning_team === team ? 'won' : 'lost'
}
