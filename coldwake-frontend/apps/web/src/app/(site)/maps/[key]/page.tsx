import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { cache } from 'react'

import { ColumnChart } from '@/components/app-matches/ColumnChart'
import { Figures } from '@/components/app-matches/Figures'
import { MatchFilters } from '@/components/app-matches/MatchFilters'
import { MatchList } from '@/components/app-matches/MatchList'
import { MatchesPage } from '@/components/app-matches/MatchesPage'
import { LEAST_FOR_A_RATE, SideShares } from '@/components/app-matches/SideShares'
import { WeekChart } from '@/components/app-matches/WeekChart'
import type { Asked } from '@/components/app/Filters/filterSpec'
import { Paginator } from '@/components/app/Paginator'
import { TablePanel } from '@/components/app/TablePanel'

import { sUseTranslation } from '@/i18n'
import { gamePicture } from '@/lib/gamePictures'
import { matchFilters, matchesQuery } from '@/lib/matchFilters'
import { UNLISTED, matchLength } from '@/lib/matches'
import { serverApi } from '@/lib/serverApi'

type Page = { params: Promise<{ key: string }>; searchParams: Promise<Asked> }

// Asked once for the title and the page.
const readMap = cache(
  async (key: string) => (await (await serverApi()).map(decodeURIComponent(key))).data ?? notFound()
)

export async function generateMetadata({ params }: Page): Promise<Metadata> {
  return { title: (await readMap((await params).key)).name }
}

export default async function MapPage({ params, searchParams }: Page) {
  const map = await readMap((await params).key)
  const [{ t }, api, asked] = await Promise.all([sUseTranslation(['matches']), serverApi(), searchParams])
  const specs = matchFilters(t, { formats: (await api.matchStatistics()).data?.formats })
  const { page_size, page = 1, ...narrowing } = matchesQuery(specs, asked)
  const { data } = await api.matches({ ...narrowing, map: [map.key], page, page_size, exclude: UNLISTED })
  return (
    <MatchesPage
      heading={map.name}
      back={{ href: '/maps', label: t('matches:homeMapsAll') }}
      picture="maps"
      portrait={gamePicture(`maps/${map.key}`)}
    >
      <Figures
        figures={[
          { label: t('matches:mapPlayed'), value: map.matches },
          { label: t('matches:mapLength'), value: matchLength(map.turns) },
          { label: t('matches:mapMostPlayers'), value: map.most_players },
        ]}
      />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <TablePanel title={t('matches:matchesAWeek')}>
          <WeekChart weeks={map.weeks} t={t} />
        </TablePanel>
        <TablePanel title={t('matches:statisticsSpread')}>
          <ColumnChart
            label={t('matches:statisticsSpread')}
            columns={map.spread.map(({ minutes, matches }) => ({ name: String(minutes), count: matches }))}
          />
          <p className="px-4 pb-4 text-xs text-muted-foreground">{t('matches:statisticsSpreadHint')}</p>
        </TablePanel>
        <TablePanel title={t('matches:mapSides')}>
          <SideShares rows={map.sides} of={t('matches:columnSide')} t={t} />
          <p className="p-4 text-xs text-muted-foreground">{t('matches:sidesHint', { least: LEAST_FOR_A_RATE })}</p>
        </TablePanel>
        <TablePanel title={t('matches:mapBest')}>
          {map.best.length === 0 && <p className="p-4 text-sm text-muted-foreground">{t('matches:mapBestNone')}</p>}
          <ol>
            {map.best.map(({ id, username, played, won }) => (
              <li
                key={id}
                className="flex justify-between gap-4 border-b border-border px-4 py-2.5 text-sm last:border-b-0"
              >
                <Link href={`/players/${id}`} className="text-primary-ink underline-offset-4 hover:underline">
                  {username}
                </Link>
                <span className="tabular-nums">{t('matches:playerWhole', { won, played })}</span>
              </li>
            ))}
          </ol>
        </TablePanel>
      </div>
      <section aria-label={t('matches:mapLatest')} className="flex flex-col gap-4">
        <h2 className="font-heading text-3xl leading-none font-bold">{t('matches:mapLatest')}</h2>
        <MatchFilters specs={specs} />
        <MatchList matches={data?.results ?? []} empty={t('matches:matchesNoneFound')} t={t} />
        {await Paginator({ queryParams: narrowing, currentPage: page, totalPages: data?.total_pages ?? 0 })}
      </section>
    </MatchesPage>
  )
}
