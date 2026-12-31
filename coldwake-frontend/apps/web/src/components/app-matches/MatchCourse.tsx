import { TablePanel } from '@/components/app/TablePanel'

import type { Translate } from '@/i18n/config'
import { TURNS_A_SECOND } from '@/lib/matches'

import type { ApiType } from '@coldwake-server/api'

import { MatchTimeline } from './MatchTimeline'
import { playerName } from './PlayerName'
import { TimeChart } from './TimeChart'

/** How a match went, as one player's game counted it: said to be unchecked, since anybody could make it up. */
export function MatchCourse({ match, t }: { match: ApiType<'Match'>; t: Translate }) {
  const minute = (turn: number) => Math.floor(turn / TURNS_A_SECOND / 60) * 60
  const lines = match.statistics.map(({ seat, income }) => ({
    // The server keeps no entry for a seat that didn't play.
    name: playerName(
      match.players.find((each) => each.seat === seat)!,
      t
    ),
    color: `--line-${(seat % 8) + 1}`,
    points: income.map((value, index) => ({ at: index * 60, value })),
  }))
  const earned = match.statistics.some(({ income }) => income.some(Boolean))
  const eventful = match.statistics.some(({ promotions, powers }) => promotions.length > 0 || !!powers?.length)
  const marks = match.statistics.flatMap(({ promotions, income }, line) =>
    promotions
      .filter(({ turn }) => minute(turn) < income.length * 60)
      .map(({ rank, turn }) => ({ line, at: minute(turn), text: String(rank) }))
  )
  return (
    <>
      <TablePanel title={t('matches:course')}>
        <p className="px-4 pt-3 text-xs text-muted-foreground">{t('matches:statisticsHint')}</p>
        <div className="p-4">
          {eventful ? <MatchTimeline match={match} t={t} /> : <p className="text-sm">{t('matches:courseNone')}</p>}
        </div>
      </TablePanel>
      <TablePanel title={t('matches:incomeTitle')}>
        {earned ? (
          <TimeChart
            label={t('matches:incomeTitle')}
            time={t('matches:columnTime')}
            lines={lines}
            marks={marks}
            jumps
            className="h-72"
          />
        ) : (
          <p className="p-4 text-sm">{t('matches:incomeNone')}</p>
        )}
      </TablePanel>
    </>
  )
}
