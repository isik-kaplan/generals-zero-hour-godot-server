import type { Translate } from '@/i18n/config'

import type { ApiType } from '@coldwake-server/api'

import { TimeChart } from './TimeChart'

/** A player's rating after each of these matches, whichever order they come in. */
export function RatingChart({ matches, player, t }: { matches: ApiType<'Match'>[]; player: string; t: Translate }) {
  // Two in the same second would be two values of one moment: the later one holds.
  const after = new Map<number, number>()
  for (const match of [...matches].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    const rating = match.players.find(({ user }) => user === player)?.rating_after
    if (typeof rating === 'number') after.set(Math.floor(Date.parse(match.created_at) / 1000), rating)
  }
  if (after.size < 2) return <p className="p-4 text-sm text-muted-foreground">{t('matches:ratingTooFew')}</p>
  return (
    <TimeChart
      label={t('matches:ratingOverTime')}
      time={t('matches:columnDay')}
      lines={[
        {
          name: t('matches:columnRating'),
          color: '--line-1',
          points: [...after].map(([at, value]) => ({ at, value })),
        },
      ]}
    />
  )
}
