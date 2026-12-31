import type { Metadata } from 'next'
import Link from 'next/link'

import { Leaderboard } from '@/components/app-matches/Leaderboard'
import { MatchesPage } from '@/components/app-matches/MatchesPage'
import { type Asked, LISTING_PAGE_SIZE, pageFrom } from '@/components/app/Filters/filterSpec'
import { Paginator } from '@/components/app/Paginator'
import { TablePanel } from '@/components/app/TablePanel'
import { Button } from '@/components/base/button'

import { sUseTranslation } from '@/i18n'
import { seasonOf } from '@/lib/matches'
import { serverApi } from '@/lib/serverApi'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await sUseTranslation(['matches'])
  return { title: t('matches:leaderboardTitle') }
}

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<Asked> }) {
  const [{ t }, api, asked] = await Promise.all([sUseTranslation(['matches']), serverApi(), searchParams])
  const season = typeof asked.season === 'string' ? asked.season : ''
  const page = pageFrom(asked)
  const { data } = await api.ratings({ season, page, page_size: LISTING_PAGE_SIZE })
  const current = seasonOf(new Date())

  return (
    <MatchesPage
      picture="leaderboard"
      heading={t('matches:leaderboardTitle')}
      description={t('matches:leaderboardLead')}
    >
      <nav aria-label={t('matches:leaderboardSeasons')} className="flex gap-2">
        {[
          { of: '', href: '/leaderboard', label: t('matches:leaderboardOverall') },
          {
            of: current,
            href: `/leaderboard?season=${current}`,
            label: t('matches:leaderboardSeason', { season: current }),
          },
        ].map(({ of, href, label }) => (
          <Button
            key={of}
            size="sm"
            variant={of === season ? 'secondary' : 'outline'}
            render={<Link href={href} aria-current={of === season ? 'page' : undefined} />}
          >
            {label}
          </Button>
        ))}
      </nav>
      <TablePanel title={season || t('matches:leaderboardOverall')}>
        <Leaderboard ratings={data?.results ?? []} before={(page - 1) * LISTING_PAGE_SIZE} t={t} />
      </TablePanel>
      {await Paginator({
        queryParams: season ? { season } : {},
        currentPage: page,
        totalPages: data?.total_pages ?? 0,
      })}
    </MatchesPage>
  )
}
