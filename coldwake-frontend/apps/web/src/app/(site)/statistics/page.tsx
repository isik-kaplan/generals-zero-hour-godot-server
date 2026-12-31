import type { Metadata } from 'next'
import Link from 'next/link'

import { ColumnChart } from '@/components/app-matches/ColumnChart'
import { Figures } from '@/components/app-matches/Figures'
import { MatchesPage } from '@/components/app-matches/MatchesPage'
import { Shares } from '@/components/app-matches/Shares'
import { LEAST_FOR_A_RATE, SideShares } from '@/components/app-matches/SideShares'
import { TimeChart } from '@/components/app-matches/TimeChart'
import { TablePanel } from '@/components/app/TablePanel'

import { sUseTranslation } from '@/i18n'
import { formatName, mapPath } from '@/lib/matches'
import { serverApi } from '@/lib/serverApi'

const MAPS = 15
const SIDES = [
  { side: 'usa', name: 'USA', color: '--usa' },
  { side: 'china', name: 'China', color: '--china' },
  { side: 'gla', name: 'GLA', color: '--gla' },
]

// The least a chart shows, however new the site is.
const LEAST_DAYS = 14
const LEAST_WEEKS = 4

/** Without what came before the first match. */
function sinceFirst<Row>(rows: Row[], least: number, some: (row: Row) => boolean): Row[] {
  return rows.slice(Math.max(0, Math.min(rows.findIndex(some), rows.length - least)))
}

const seconds = (day: string) => Date.parse(day) / 1000

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await sUseTranslation(['matches'])
  return { title: t('matches:statisticsTitle') }
}

export default async function StatisticsPage() {
  const [{ t }, api] = await Promise.all([sUseTranslation(['matches']), serverApi()])
  const [{ data }, maps] = await Promise.all([api.matchStatistics(), api.maps()])
  if (!data?.matches) {
    return <MatchesPage heading={t('matches:statisticsTitle')}>{t('matches:statisticsEmpty')}</MatchesPage>
  }
  const lengths = {
    under_10: t('matches:length_under_10'),
    from_10: t('matches:length_from_10'),
    from_20: t('matches:length_from_20'),
    from_40: t('matches:length_from_40'),
  }
  const days = sinceFirst(data.days, LEAST_DAYS, ({ matches }) => matches > 0)
  const weeks = sinceFirst(data.weeks, LEAST_WEEKS, ({ sides }) => sides.some(({ played }) => played > 0))
  const counted = { counted: t('matches:columnMatches'), share: t('matches:share'), empty: t('matches:matchesEmpty') }
  const linked = 'text-primary-ink underline-offset-4 hover:underline'
  return (
    <MatchesPage heading={t('matches:statisticsTitle')} description={t('matches:statisticsLead')} picture="statistics">
      <Figures
        figures={[
          { label: t('matches:statisticsMatches'), value: data.matches },
          { label: t('matches:statisticsComputers'), value: data.with_computers },
          { label: t('matches:filterPeopleOnly'), value: data.matches - data.with_computers },
        ]}
      />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <TablePanel title={t('matches:statisticsDays')}>
          <TimeChart
            label={t('matches:statisticsDays')}
            time={t('matches:columnDay')}
            lines={[
              {
                name: t('matches:columnMatches'),
                color: '--line-1',
                points: days.map(({ day, matches }) => ({ at: seconds(day), value: matches })),
              },
            ]}
            bars
          />
        </TablePanel>
        <TablePanel title={t('matches:statisticsWeeks')}>
          <TimeChart
            label={t('matches:statisticsWeeks')}
            time={t('matches:columnWeek')}
            lines={SIDES.map(({ side, name, color }) => ({
              name,
              color,
              points: weeks.map(({ week, sides }) => {
                const { played, won } = sides.find((each) => each.side === side)!
                return { at: seconds(week), value: played < LEAST_FOR_A_RATE ? null : (100 * won) / played }
              }),
            }))}
            percent
          />
          <p className="px-4 pb-4 text-xs text-muted-foreground">
            {t('matches:statisticsWeeksHint', { least: LEAST_FOR_A_RATE })}
          </p>
        </TablePanel>
      </div>
      {/* Columns that fill from the top, whatever each panel's height. */}
      <div className="columns-1 gap-6 *:mb-6 *:break-inside-avoid lg:columns-2 2xl:columns-3">
        <TablePanel title={t('matches:statisticsSides')}>
          <SideShares rows={data.sides} of={t('matches:columnSide')} t={t} />
          <p className="p-4 text-xs text-muted-foreground">{t('matches:sidesHint', { least: LEAST_FOR_A_RATE })}</p>
        </TablePanel>
        <TablePanel title={t('matches:statisticsSpread')}>
          <ColumnChart
            label={t('matches:statisticsSpread')}
            columns={data.spread.map(({ minutes, matches }) => ({ name: String(minutes), count: matches }))}
          />
          <p className="px-4 pb-4 text-xs text-muted-foreground">{t('matches:statisticsSpreadHint')}</p>
        </TablePanel>
        <TablePanel title={t('matches:statisticsGenerals')}>
          <SideShares rows={data.factions} of={t('matches:columnFaction')} t={t} />
        </TablePanel>
        <TablePanel title={t('matches:statisticsFormats')}>
          <Shares
            of={t('matches:columnFormat')}
            {...counted}
            rows={data.formats.map(({ format, matches }) => ({
              key: format,
              label: (
                <Link href={`/matches?formats=${format}`} className={linked}>
                  {formatName(format, t)}
                </Link>
              ),
              count: matches,
            }))}
          />
        </TablePanel>
        <TablePanel title={t('matches:statisticsLengths')}>
          <Shares
            of={t('matches:columnLength')}
            {...counted}
            rows={data.lengths.map(({ length, matches }) => ({
              key: length,
              label: (
                <Link href={`/matches?length=${length}`} className={linked}>
                  {lengths[length]}
                </Link>
              ),
              count: matches,
            }))}
          />
        </TablePanel>
        <TablePanel title={t('matches:statisticsMaps')}>
          <Shares
            of={t('matches:columnMap')}
            {...counted}
            rows={(maps.data ?? []).slice(0, MAPS).map(({ key, name, matches }) => ({
              key,
              label: (
                <Link href={mapPath(key)} className={`${linked} capitalize`}>
                  {name}
                </Link>
              ),
              count: matches,
            }))}
          />
        </TablePanel>
      </div>
    </MatchesPage>
  )
}
