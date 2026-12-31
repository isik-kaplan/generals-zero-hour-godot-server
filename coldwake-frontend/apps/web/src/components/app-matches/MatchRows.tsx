'use client'

import Link from 'next/link'

import type React from 'react'

import { ChevronRightIcon, PlayIcon, TrophyIcon } from 'lucide-react'

import { useClientTranslation } from '@/i18n/client'
import type { Translate } from '@/i18n/config'
import { formatName, mapPath, matchLength, teamsOf } from '@/lib/matches'
import { useDays } from '@/lib/useDays'
import { cn } from '@/lib/utils'

import type { ApiType } from '@coldwake-server/api'

import { playerName } from './PlayerName'
import { SideIcon } from './SideMark'

type Match = ApiType<'Match'>
type Player = Match['players'][number]

// A side's names in a row; its match's page has them all.
const SHOWN = 2

const HEAD = 'px-3 py-2.5 text-left text-xs font-medium text-muted-foreground'
const LINK = 'relative z-10 underline-offset-4 outline-none hover:underline focus-visible:underline'

/** Matches by day, one table with the same columns in every row; where it is narrow, each row is a small card. A row
 *  opens its match wherever it is pressed, but for the names of its map and its players, which lead to theirs. The
 *  side of player `of` stands first. */
export function MatchRows({ matches, of }: { matches: Match[]; of?: string }) {
  const { t } = useClientTranslation(['matches'])
  const { days, time } = useDays(matches, ({ created_at }) => created_at)
  // Shown as a grid where it is narrow, a table loses its meaning to a screen reader unless it says it is one.
  return (
    <div className="@container border border-border bg-card">
      <table role="table" className="w-full table-fixed text-sm @max-4xl:block">
        <thead role="rowgroup" className="@max-4xl:sr-only">
          <tr role="row">
            <th role="columnheader" className={cn(HEAD, 'w-[19%] pl-5 @7xl:w-[21%]')}>
              {t('matches:columnMap')}
            </th>
            <th role="columnheader" className={cn(HEAD, 'w-20 @7xl:w-[8%]')}>
              {t('matches:columnFormat')}
            </th>
            <th role="columnheader" className={HEAD}>
              {t('matches:columnSideOne')}
            </th>
            <th role="columnheader" className={HEAD}>
              {t('matches:columnSideTwo')}
            </th>
            <th role="columnheader" className={cn(HEAD, 'w-28 @7xl:w-[11%]')}>
              {t('matches:columnResult')}
            </th>
            <th role="columnheader" className={cn(HEAD, 'w-20 text-right @7xl:w-[8%]')}>
              {t('matches:columnLength')}
            </th>
            <th role="columnheader" className={cn(HEAD, 'w-26 text-right @7xl:w-[9%]')}>
              {t('matches:columnTime')}
            </th>
            <th role="columnheader" className={cn(HEAD, 'w-32 @7xl:w-[12%]')}>
              <span className="sr-only">{t('matches:columnWatch')}</span>
            </th>
          </tr>
        </thead>
        {days.map(({ day, heading, rows }) => (
          <tbody key={day} role="rowgroup" className="@max-4xl:block">
            <tr role="row" className="border-t border-border bg-muted @max-4xl:block">
              <th
                role="rowheader"
                colSpan={8}
                className="px-5 py-2 text-left text-xs font-semibold @max-4xl:block @max-4xl:px-4"
              >
                {heading}
              </th>
            </tr>
            {rows.map((match) => (
              <Row key={match.id} match={match} of={of} t={t}>
                <span className="sr-only">{t('matches:rowMatch', { map: match.map, day: heading })} </span>
                {time(match.created_at)}
              </Row>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  )
}

const CARD =
  '@max-4xl:grid @max-4xl:grid-cols-4 @max-4xl:items-center @max-4xl:gap-x-3 @max-4xl:gap-y-2 @max-4xl:px-4 @max-4xl:py-3 @max-4xl:[grid-template-areas:"map_map_format_length"_"one_one_two_two"_"time_result_watch_watch"]'
const CELL = 'px-3 py-2 @max-4xl:min-w-0 @max-4xl:p-0'

function Row({ match, of, t, children }: { match: Match; of?: string; t: Translate; children: React.ReactNode }) {
  const [one, two, ...rest] = sidesOf(match, of)
  return (
    <tr
      role="row"
      className={cn('group relative border-t border-border transition-colors hover:bg-muted/60 @4xl:h-14', CARD)}
    >
      <td role="cell" className={cn(CELL, 'truncate pl-5 [grid-area:map]')}>
        <Link
          href={mapPath(match.map)}
          title={match.map}
          className={cn(LINK, 'font-heading text-lg font-semibold capitalize')}
        >
          {match.map}
        </Link>
      </td>
      <td role="cell" className={cn(CELL, 'text-muted-foreground [grid-area:format] @max-4xl:text-right')}>
        {formatName(match.format, t)}
      </td>
      <td role="cell" className={cn(CELL, '[grid-area:one] @max-4xl:self-start')}>
        <Side players={one} match={match} t={t} />
      </td>
      <td role="cell" className={cn(CELL, '[grid-area:two] @max-4xl:self-start')}>
        {two && <Side players={two} others={rest.flat()} match={match} t={t} />}
      </td>
      <td
        role="cell"
        className={cn(CELL, 'whitespace-nowrap text-muted-foreground [grid-area:result] @max-4xl:text-xs')}
      >
        {match.winning_team === null && t(match.status === 'disputed' ? 'matches:disputed' : 'matches:noWinner')}
      </td>
      <td role="cell" className={cn(CELL, 'text-right tabular-nums [grid-area:length]')}>
        {matchLength(match.turns)}
      </td>
      <td
        role="cell"
        className={cn(
          CELL,
          'text-right whitespace-nowrap text-muted-foreground tabular-nums [grid-area:time] @max-4xl:text-left @max-4xl:text-xs'
        )}
      >
        {/* The whole row is this link; the names lie above it. */}
        <Link
          href={`/matches/${match.id}`}
          className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
        >
          {children}
        </Link>
      </td>
      <td role="cell" className={cn(CELL, 'pr-4 text-right [grid-area:watch]')}>
        {match.watchable === 'yes' ? (
          <span className="inline-flex h-8 items-center gap-1.5 painted bg-primary px-3 font-medium text-primary-foreground transition-colors group-hover:bg-primary/90">
            <PlayIcon aria-hidden className="size-3.5 fill-current" />
            {t('matches:watch')}
          </span>
        ) : (
          <ChevronRightIcon
            aria-hidden
            className="ml-auto size-5 text-muted-foreground opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
          />
        )}
      </td>
    </tr>
  )
}

/** The match's sides, that of player `of` first, or the one that won among more than two: a row names only two. */
function sidesOf(match: Match, of?: string): Player[][] {
  const teams = teamsOf(match.players)
  const first = (players: Player[]) =>
    of ? players.some(({ user }) => user === of) : teams.length > 2 && players[0].team === match.winning_team
  return [...teams.filter(first), ...teams.filter((players) => !first(players))]
}

/** One side's players, a line each, and after them how many more: of theirs and of `others`, whose sides have no
 *  column of their own. */
function Side({
  players,
  others = [],
  match,
  t,
}: {
  players: Player[]
  others?: Player[]
  match: Match
  t: Translate
}) {
  const won = match.winning_team === players[0].team
  const more = [...players.slice(SHOWN), ...others]
  const shown = players.slice(0, SHOWN)
  return (
    <ul
      className={cn(
        'leading-6',
        won && 'font-semibold',
        !won && match.winning_team !== null && 'text-muted-foreground'
      )}
    >
      {shown.map((player, index) => (
        <li key={player.id} className="flex min-w-0 items-center gap-2">
          <SideIcon faction={player.faction} className="relative z-10" />
          <Name player={player} t={t} />
          {won && index === 0 && (
            <>
              <TrophyIcon aria-hidden className="size-3.5 shrink-0" />
              <span className="sr-only">{t('matches:won')}</span>
            </>
          )}
          {more.length > 0 && index === shown.length - 1 && (
            <span
              title={more.map((each) => playerName(each, t)).join(', ')}
              className="relative z-10 shrink-0 text-xs font-normal text-muted-foreground"
            >
              <span aria-hidden>{t('matches:morePlayers', { more: more.length })}</span>
              <span className="sr-only">
                {t('matches:morePlayersNamed', {
                  more: more.length,
                  names: more.map((each) => playerName(each, t)).join(', '),
                })}
              </span>
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

function Name({ player, t }: { player: Player; t: Translate }) {
  if (player.username) {
    return (
      <Link href={`/players/${player.user}`} title={player.username} className={cn(LINK, 'truncate')}>
        {player.username}
      </Link>
    )
  }
  if (player.user || player.computer) {
    return <span className="truncate font-normal text-muted-foreground">{playerName(player, t)}</span>
  }
  return (
    <>
      <span className="truncate">{player.name}</span>
      <span className="shrink-0 text-xs font-normal text-muted-foreground">{t('matches:guestWord')}</span>
    </>
  )
}
