import { Fragment } from 'react'

import { TrophyIcon } from 'lucide-react'

import type { Translate } from '@/i18n/config'
import { endedFor, factionName, teamsOf } from '@/lib/matches'
import { cn } from '@/lib/utils'

import type { ApiType } from '@coldwake-server/api'

import { FactionArt } from './FactionArt'
import { PlayerName } from './PlayerName'

type Match = ApiType<'Match'>

/** Everybody who played a match, side by side of it: what, how it ended for them, what it did to their rating, and
 *  what their game counted. `colors` are the seats' own in the match, where they are known. */
export function MatchTeams({ match, colors, t }: { match: Match; colors?: Map<number, string>; t: Translate }) {
  return (
    <div className="grid grid-cols-1 overflow-hidden border border-border bg-card sm:grid-cols-[repeat(auto-fit,minmax(17rem,1fr))]">
      {teamsOf(match.players).map((players, index) => {
        const ended = endedFor(match, players[0].team)
        return (
          <section
            key={players[0].team}
            aria-label={t('matches:sideNumber', { number: index + 1 })}
            // Its right and lower line lie on the frame at the ends of the grid.
            className="-mr-px -mb-px border-r border-b border-border"
          >
            <h3 className="flex items-center gap-2 px-4 pt-3 text-xs text-muted-foreground">
              {t('matches:sideNumber', { number: index + 1 })}
              {ended && (
                <span className={cn('flex items-center gap-1', ended === 'won' && 'font-semibold text-foreground')}>
                  {ended === 'won' && <TrophyIcon aria-hidden className="size-3.5" />}
                  {t(`matches:${ended}`)}
                </span>
              )}
            </h3>
            <ul className="divide-y divide-border">
              {players.map((player) => (
                <Seat key={player.id} match={match} player={player} color={colors?.get(player.seat)} t={t} />
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function Seat({
  match,
  player,
  color,
  t,
}: {
  match: Match
  player: Match['players'][number]
  color?: string
  t: Translate
}) {
  const counted = match.statistics.find(({ seat }) => seat === player.seat)
  const income = counted?.income ?? []
  const facts = [
    { label: t('matches:factIncome'), value: income.length > 0 && mean(income) },
    { label: t('matches:factRank'), value: counted && Math.max(1, ...counted.promotions.map(({ rank }) => rank)) },
    { label: t('matches:factBuilders'), value: counted?.builders_killed },
  ]
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex items-start gap-3">
        <FactionArt faction={player.faction} className="size-14" />
        <div className="min-w-0 grow">
          <p className="flex items-center gap-2 font-semibold wrap-anywhere">
            {color && (
              <span aria-hidden className="size-2.5 shrink-0 border border-border" style={{ background: color }} />
            )}
            <PlayerName player={player} t={t} />
          </p>
          <p className="text-xs text-muted-foreground">{factionName(player.faction)}</p>
        </div>
        {match.rated && player.rating_before !== null && player.rating_after !== null && (
          <p className="text-right text-xs whitespace-nowrap text-muted-foreground tabular-nums">
            <strong className="font-heading text-xl leading-none text-foreground">{player.rating_after}</strong>
            <br />
            {t('matches:ratingChange', { change: signed(player.rating_after - player.rating_before) })}
          </p>
        )}
      </div>
      {counted && (
        <dl className="grid grid-cols-[1fr_auto] max-w-80 gap-x-4 max-sm:hidden pl-17 text-xs tabular-nums">
          {facts.map(({ label, value }) => (
            <Fragment key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right">{typeof value === 'number' ? value.toLocaleString('en') : '–'}</dd>
            </Fragment>
          ))}
        </dl>
      )}
    </li>
  )
}

const mean = (amounts: number[]) => Math.round(amounts.reduce((sum, each) => sum + each, 0) / amounts.length)
const signed = (change: number) => (change > 0 ? `+${change}` : String(change))
