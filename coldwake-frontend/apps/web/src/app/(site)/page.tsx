import Link from 'next/link'

import type React from 'react'

import { PlayIcon } from 'lucide-react'

import { Leaders } from '@/components/app-matches/Leaders'
import { MapList } from '@/components/app-matches/MapList'
import { MatchList } from '@/components/app-matches/MatchList'
import { CORE } from '@/components/app-matches/MatchesPage'
import { Sides } from '@/components/app-matches/Sides'
import { WatchShowcase, eventful } from '@/components/app-matches/WatchShowcase'
import { SceneArt } from '@/components/app/SceneArt'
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
      <section className="dusk worn border-b border-border bg-canvas">
        <div className="relative isolate h-[min(38rem,58svh)] min-h-80 overflow-hidden border-b border-border">
          <SceneArt
            pictures={['scenes/tanks']}
            at="50% 45%"
            pixels="hero"
            pixelsAt="62%"
            className="absolute inset-0 -z-20"
          />
          <div className="absolute inset-x-0 top-0 -z-10 h-3/4 bg-linear-to-b from-canvas via-canvas/60 to-transparent" />
          <h1
            className={`${CORE} pt-6 font-heading text-[clamp(4.25rem,15vw,12rem)] leading-[0.82] font-bold tracking-tight uppercase md:pt-8`}
          >
            {brand.name}
          </h1>
        </div>
        <div className={`${CORE} grid gap-6 py-8 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-end`}>
          <div className="flex max-w-2xl flex-col gap-2">
            <p className="text-lg text-pretty sm:text-2xl sm:leading-snug">{t('matches:homeLead')}</p>
            <p className="text-sm text-pretty text-muted-foreground">{t('matches:homeNote')}</p>
            {session && (
              <p className="text-sm text-muted-foreground">{t('auth:signedInAs', { name: session.user.display })}</p>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            {best && (
              <Button size="lg" className="h-12 px-6 text-base" render={<Link href={`/matches/${best.id}`} />}>
                <PlayIcon aria-hidden className="fill-current" />
                {t('matches:homeWatch')}
              </Button>
            )}
            <Button
              size="lg"
              variant={best ? 'outline' : 'default'}
              className="h-12 px-6 text-base"
              render={<a href={DOWNLOAD_PAGE} />}
            >
              {t('matches:homeDownload')}
            </Button>
            {open && (
              <Button size="lg" variant="outline" className="h-12 px-6 text-base" render={<Link href="/auth/signup" />}>
                {t('auth:signupLink')}
              </Button>
            )}
          </div>
          {(applicationsAreOn(me) || (me && mayEnterAdmin(me))) && (
            <div className="flex flex-wrap gap-2 xl:col-span-full">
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
      </section>
      {best && <WatchShowcase match={best} t={t} />}
      {statistics.data && statistics.data.matches > 0 && (
        <section aria-label={t('matches:statisticsSides')} className={`${CORE} pt-10`}>
          <Sides sides={statistics.data.sides} t={t} />
        </section>
      )}
      <div
        className={`${CORE} grid gap-x-8 gap-y-10 py-10 xl:grid-cols-[minmax(0,1fr)_21rem] 2xl:grid-cols-[minmax(0,1fr)_25rem]`}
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
        <h2 className="font-heading text-3xl leading-none font-bold">{title}</h2>
        <Link href={all} className="py-1 text-sm text-primary-ink underline underline-offset-4">
          {label}
        </Link>
      </div>
      {children}
    </section>
  )
}
