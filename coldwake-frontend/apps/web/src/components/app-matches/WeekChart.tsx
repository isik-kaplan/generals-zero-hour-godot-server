import type { Translate } from '@/i18n/config'

import type { ApiType } from '@coldwake-server/api'

import { TimeChart } from './TimeChart'

/** How many matches there were in each of the last weeks. */
export function WeekChart({ weeks, t }: { weeks: ApiType<'WeekCount'>[]; t: Translate }) {
  return (
    <TimeChart
      label={t('matches:matchesAWeek')}
      time={t('matches:columnWeek')}
      lines={[
        {
          name: t('matches:columnMatches'),
          color: '--line-1',
          points: weeks.map(({ week, matches }) => ({ at: Date.parse(week) / 1000, value: matches })),
        },
      ]}
      bars
    />
  )
}
