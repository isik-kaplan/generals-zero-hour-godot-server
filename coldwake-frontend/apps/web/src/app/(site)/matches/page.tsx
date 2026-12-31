import type { Metadata } from 'next'

import { MatchFilters } from '@/components/app-matches/MatchFilters'
import { MatchList } from '@/components/app-matches/MatchList'
import { MatchesPage } from '@/components/app-matches/MatchesPage'
import type { Asked } from '@/components/app/Filters/filterSpec'
import { Paginator } from '@/components/app/Paginator'

import { sUseTranslation } from '@/i18n'
import { matchFilters, matchesQuery, playersAsked } from '@/lib/matchFilters'
import { UNLISTED } from '@/lib/matches'
import { serverApi } from '@/lib/serverApi'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await sUseTranslation(['matches'])
  return { title: t('matches:matchesTitle') }
}

export default async function RecentMatchesPage({ searchParams }: { searchParams: Promise<Asked> }) {
  const [{ t }, api, asked] = await Promise.all([sUseTranslation(['matches']), serverApi(), searchParams])
  const [statistics, maps, ...players] = await Promise.all([
    api.matchStatistics(),
    api.maps(),
    ...playersAsked(asked).map((id) => api.player(id)),
  ])
  const specs = matchFilters(t, { formats: statistics.data?.formats, maps: maps.data })
  const { page = 1, ...query } = matchesQuery(specs, asked)
  const { data } = await api.matches({ ...query, page, exclude: UNLISTED })
  const { page_size: _, ...narrowing } = query
  const narrowed = Object.keys(narrowing).length > 0

  return (
    <MatchesPage heading={t('matches:matchesTitle')}>
      <MatchFilters
        specs={specs}
        players={players.flatMap(({ data }) => (data ? [{ value: data.id, label: data.username }] : []))}
      />
      {narrowed && data && (
        <p role="status" className="-my-2 text-sm text-muted-foreground">
          {t('matches:mapMatches', { count: data.count })}
        </p>
      )}
      <MatchList matches={data?.results ?? []} empty={narrowed ? t('matches:matchesNoneFound') : undefined} t={t} />
      {await Paginator({ queryParams: narrowing, currentPage: page, totalPages: data?.total_pages ?? 0 })}
    </MatchesPage>
  )
}
