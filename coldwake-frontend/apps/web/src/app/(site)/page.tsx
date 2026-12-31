import Link from 'next/link'

import type React from 'react'

import { PlayIcon } from 'lucide-react'

import { Leaders } from '@/components/app-matches/Leaders'
import { MapList } from '@/components/app-matches/MapList'
import { MatchList } from '@/components/app-matches/MatchList'
import { CORE } from '@/components/app-matches/MatchesPage'
import { Sides } from '@/components/app-matches/Sides'
import { WatchShowcase, eventful } from '@/components/app-matches/WatchShowcase'
import { Units } from '@/components/app/Units'
import { Button } from '@/components/base/button'

import { sUseTranslation } from '@/i18n'
import { applicationsAreOn, mayEnterAdmin } from '@/lib/access'
import { getSession } from '@/lib/getSession'
import { DOWNLOAD_PAGE, UNLISTED } from '@/lib/matches'
import { serverApi } from '@/lib/serverApi'
import { signupOpen } from '@/lib/signupOpen'

import brand from '@coldwake-server/brand/brand.json'

// How many of each the page shows, and among how many it looks for the match most happened in.
const MATCHES = 8
const LEADERS = 5
const MAPS = 5
const LOOKED_AT = 12

export default async function HomePage() {
  const session = await getSession()
  const [{ t }, api] = await Promise.all([sUseTranslation(['auth', 'matches']), serverApi()])
  const [me, open, matches, watchable, ratings, maps, statistics] = await Promise.all([
    // Only asked of somebody signed in: it decides which of the pages beyond their own profile they reach.
    session ? api.me().then(({ data }) => data) : undefined,
    !session && signupOpen(),
    api.matches({ page_size: MATCHES, exclude: UNLISTED }),
    api.matches({ page_size: LOOKED_AT, watchable: true, exclude: ['replay'] }),
    api.ratings({ season: '', page_size: LEADERS }),
    api.maps(),
    api.matchStatistics(),
  ])
  const best = eventful(watchable.data?.results ?? [])
  const leaders = ratings.data?.results ?? []
  const played = maps.data?.slice(0, MAPS) ?? []

  return (
    <div>
      <section className="border-b border-border">
        <div
          className={`${CORE} grid gap-x-10 gap-y-6 pt-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:pt-10 [&>*:not([aria-hidden])]:pb-8`}
        >
          <div className="flex flex-col gap-5">
            <div className="flex max-w-xl flex-col gap-2">
              <h1 className="font-heading text-3xl leading-none font-bold">{brand.name}</h1>
              <p className="text-pretty">{t('matches:homeLead')}</p>
              <p className="text-sm text-pretty text-muted-foreground">{t('matches:homeNote')}</p>
              {session && (
                <p className="text-sm text-muted-foreground">{t('auth:signedInAs', { name: session.user.display })}</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {best && (
                <Button render={<Link href={`/matches/${best.id}`} />}>
                  <PlayIcon aria-hidden className="fill-current" />
                  {t('matches:homeWatch')}
                </Button>
              )}
              <Button variant={best ? 'outline' : 'default'} render={<a href={DOWNLOAD_PAGE} />}>
                {t('matches:homeDownload')}
              </Button>
              {open && (
                <Button variant="outline" render={<Link href="/auth/signup" />}>
                  {t('auth:signupLink')}
                </Button>
              )}
            </div>
            {(applicationsAreOn(me) || (me && mayEnterAdmin(me))) && (
              <div className="flex flex-wrap gap-2">
                {applicationsAreOn(me) && (
                  <Button size="sm" variant="outline" render={<Link href="/applications" />}>
                    {t('auth:homeApplicationsLink')}
                  </Button>
                )}
                {me && mayEnterAdmin(me) && (
                  // A plain link: the admin is another host, which /admin redirects to.
                  <Button size="sm" variant="outline" render={<a href="/admin" />}>
                    {t('auth:homeAdminLink')}
                  </Button>
                )}
              </div>
            )}
          </div>
          <div aria-hidden className="flex flex-col gap-6 max-lg:hidden">
            <Units units={['helicopter']} className="pl-24" />
            <Units units={['buggy', 'tank_battle', 'tank_heavy']} />
          </div>
        </div>
      </section>
      {best && <WatchShowcase match={best} t={t} />}
      {statistics.data && statistics.data.matches > 0 && (
        <section aria-label={t('matches:statisticsSides')} className={`${CORE} pt-8`}>
          <Sides sides={statistics.data.sides} t={t} />
        </section>
      )}
      <div
        className={`${CORE} grid gap-x-8 gap-y-8 py-8 xl:grid-cols-[minmax(0,1fr)_21rem] 2xl:grid-cols-[minmax(0,1fr)_25rem]`}
      >
        <Glimpse title={t('matches:homeMatchesTitle')} all="/matches" label={t('matches:homeMatchesAll')}>
          <MatchList matches={matches.data?.results ?? []} t={t} />
        </Glimpse>
        <div className="grid content-start gap-x-8 gap-y-10 md:grid-cols-2 xl:grid-cols-1">
          {leaders.length > 0 && (
            <Glimpse title={t('matches:homeLeadersTitle')} all="/leaderboard" label={t('matches:homeLeadersAll')}>
              <Leaders ratings={leaders} t={t} />
            </Glimpse>
          )}
          {played.length > 0 && (
            <Glimpse title={t('matches:homeMapsTitle')} all="/maps" label={t('matches:homeMapsAll')}>
              <MapList maps={played} t={t} />
            </Glimpse>
          )}
        </div>
      </div>
    </div>
  )
}

function Glimpse({
  title,
  all,
  label,
  children,
}: {
  title: string
  all: string
  label: string
  children: React.ReactNode
}) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="font-heading text-xl leading-none font-bold">{title}</h2>
        <Link href={all} className="py-1 text-sm text-primary-ink underline underline-offset-4">
          {label}
        </Link>
      </div>
      {children}
    </section>
  )
}
