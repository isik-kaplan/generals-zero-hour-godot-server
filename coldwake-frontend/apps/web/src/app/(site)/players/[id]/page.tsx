import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { cache } from 'react'

import { Figures } from '@/components/app-matches/Figures'
import { MatchFilters } from '@/components/app-matches/MatchFilters'
import { MatchList } from '@/components/app-matches/MatchList'
import { MatchesPage } from '@/components/app-matches/MatchesPage'
import { FactionTable, RatingTable } from '@/components/app-matches/PlayerTables'
import { RatingChart } from '@/components/app-matches/RatingChart'
import { LEAST_FOR_A_RATE, SideShares } from '@/components/app-matches/SideShares'
import { WeekChart } from '@/components/app-matches/WeekChart'
import type { Asked } from '@/components/app/Filters/filterSpec'
import { Paginator } from '@/components/app/Paginator'
import { TablePanel } from '@/components/app/TablePanel'

import { sUseTranslation } from '@/i18n'
import { gamePicture } from '@/lib/gamePictures'
import { matchFilters, matchesQuery } from '@/lib/matchFilters'
import { UNLISTED, sideOf } from '@/lib/matches'
import { serverApi } from '@/lib/serverApi'

// The rated matches its line is drawn from, the latest.
const CHARTED = 200

const SIDES = ['usa', 'china', 'gla'] as const

type Page = { params: Promise<{ id: string }>; searchParams: Promise<Asked> }

// Asked once for the title and the page.
const readPlayer = cache(async (id: string) => (await (await serverApi()).player(id)).data ?? notFound())

export async function generateMetadata({ params }: Page): Promise<Metadata> {
  return { title: (await readPlayer((await params).id)).username }
}

export default async function PlayerPage({ params, searchParams }: Page) {
  const player = await readPlayer((await params).id)
  const [{ t }, api, asked] = await Promise.all([sUseTranslation(['matches']), serverApi(), searchParams])
  const [statistics, maps, rated] = await Promise.all([
    api.matchStatistics(),
    api.maps(),
    api.matches({ player: [player.id], rated: true, page_size: CHARTED, exclude: UNLISTED }),
  ])
  const charted = rated.data?.results ?? []
  const overall = player.ratings.find(({ season }) => !season)
  const played = player.factions.reduce((sum, each) => sum + each.played, 0)
  const won = player.factions.reduce((sum, each) => sum + each.won, 0)
  const sides = SIDES.map((side) => {
    const rows = player.factions.filter(({ faction }) => sideOf(faction) === side)
    const sum = (of: 'played' | 'won') => rows.reduce((all, each) => all + each[of], 0)
    return { side, played: sum('played'), won: sum('won') }
  })
  const most = [...player.factions].sort((a, b) => b.played - a.played)[0]?.faction
  // Whom they play most, of those with a portrait.
  const [general] = player.factions
    .filter(({ faction }) => faction.endsWith('General'))
    .sort((a, b) => b.played - a.played)
  const specs = matchFilters(t, { formats: statistics.data?.formats, maps: maps.data }, true)
  const { player: _, page_size, page = 1, ...narrowing } = matchesQuery(specs, asked)
  const { data } = await api.matches({ ...narrowing, player: [player.id], page, page_size, exclude: UNLISTED })

  return (
    <MatchesPage
      heading={player.username}
      back={{ href: '/leaderboard', label: t('matches:leaderboardTitle') }}
      picture="player"
      scene={most && sideOf(most)}
      portrait={general && gamePicture(`generals/${general.faction}`)}
    >
      <Figures
        figures={[
          ...(overall ? [{ label: t('matches:columnRating'), value: overall.points }] : []),
          { label: t('matches:columnMatches'), value: played },
          { label: t('matches:columnWins'), value: won },
          { label: t('matches:columnWinRate'), value: played ? `${Math.round((100 * won) / played)}%` : '–' },
        ]}
      />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        {overall && (
          <TablePanel title={t('matches:ratingOverTime')}>
            <RatingChart matches={charted} player={player.id} t={t} />
          </TablePanel>
        )}
        <TablePanel title={t('matches:matchesAWeek')}>
          <WeekChart weeks={player.weeks} t={t} />
        </TablePanel>
        <div className="flex min-w-0 flex-col gap-6">
          <TablePanel title={t('matches:playerSides')}>
            <SideShares rows={sides} of={t('matches:columnSide')} t={t} />
            <p className="p-4 text-xs text-muted-foreground">{t('matches:sidesHint', { least: LEAST_FOR_A_RATE })}</p>
          </TablePanel>
          {overall && (
            <TablePanel title={t('matches:playerRecord')}>
              <RatingTable ratings={player.ratings} t={t} />
            </TablePanel>
          )}
        </div>
        <TablePanel title={t('matches:playerFactions')}>
          <FactionTable factions={player.factions} t={t} />
        </TablePanel>
      </div>
      <section aria-label={t('matches:playerMatches')} className="flex flex-col gap-3">
        <h2 className="font-heading text-3xl leading-none font-bold">{t('matches:playerMatches')}</h2>
        <MatchFilters specs={specs} />
        <MatchList matches={data?.results ?? []} of={player.id} t={t} />
      </section>
      {await Paginator({ queryParams: narrowing, currentPage: page, totalPages: data?.total_pages ?? 0 })}
    </MatchesPage>
  )
}
