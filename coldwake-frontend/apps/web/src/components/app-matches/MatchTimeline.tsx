import type { Translate } from '@/i18n/config'
import { matchLength, powerName } from '@/lib/matches'
import { cn } from '@/lib/utils'

import type { ApiType } from '@coldwake-server/api'

import { playerName } from './PlayerName'
import { SideMark } from './SideMark'

type Match = ApiType<'Match'>

/** When each player rose in rank and what they chose for it, along the length of the match. */
export function MatchTimeline({ match, t }: { match: Pick<Match, 'players' | 'statistics' | 'turns'>; t: Translate }) {
  return (
    <ul className="flex flex-col gap-4">
      {match.statistics.map(({ seat, promotions, powers = [] }) => {
        // The server keeps no entry for a seat that didn't play.
        const player = match.players.find((each) => each.seat === seat)!
        const moments = [
          ...powers.map(({ name, turn }) => ({
            turn,
            rank: 0,
            said: t('matches:power', { name: powerName(name), at: matchLength(turn) }),
          })),
          ...promotions.map(({ rank, turn }) => ({
            turn,
            rank,
            said: t('matches:promotion', { rank, at: matchLength(turn) }),
          })),
        ].sort((a, b) => a.turn - b.turn)
        return (
          <li key={seat} className="grid gap-x-6 gap-y-2 sm:grid-cols-[13rem_minmax(0,1fr)] sm:items-center">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-semibold">{playerName(player, t)}</span>
              <SideMark faction={player.faction} className="text-xs text-muted-foreground" />
            </p>
            <ol
              aria-label={t('matches:timeline', { name: playerName(player, t) })}
              className="relative mx-3 h-7 bg-[linear-gradient(var(--border),var(--border))] bg-size-[100%_2px] bg-center bg-no-repeat"
            >
              {moments.map(({ turn, rank, said }, index) => (
                <li
                  key={index}
                  title={said}
                  style={{ left: `${Math.min(100, (100 * turn) / match.turns)}%` }}
                  className={cn('absolute top-1/2 -translate-1/2', rank && 'z-10')}
                >
                  <span className="sr-only">{said}</span>
                  {rank ? (
                    <span
                      aria-hidden
                      className="grid size-6 place-items-center bg-primary font-heading text-base leading-none font-bold text-primary-foreground"
                    >
                      {rank}
                    </span>
                  ) : (
                    <span aria-hidden className="block h-4 w-1 bg-foreground/70" />
                  )}
                </li>
              ))}
            </ol>
          </li>
        )
      })}
    </ul>
  )
}
