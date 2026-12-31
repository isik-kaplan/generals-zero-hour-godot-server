import Link from 'next/link'

import { PlayIcon } from 'lucide-react'

import { SceneArt } from '@/components/app/SceneArt'
import { Button } from '@/components/base/button'

import type { Translate } from '@/i18n/config'
import { matchLength, numberedPlayers } from '@/lib/matches'

import type { ApiType } from '@coldwake-server/api'

import { MatchTimeline } from './MatchTimeline'
import { CORE } from './MatchesPage'

type Match = ApiType<'Match'>

const moments = ({ statistics }: Match) =>
  statistics.reduce((sum, { promotions, powers = [] }) => sum + promotions.length + powers.length, 0)

/** The match most happened in. */
export function eventful(matches: Match[]): Match | undefined {
  return [...matches].sort((a, b) => moments(b) - moments(a))[0]
}

/** Watching a match in the browser, shown with the course of a real one that can be. */
export function WatchShowcase({ match, t }: { match: Match; t: Translate }) {
  return (
    <section aria-labelledby="watch" className="dusk relative isolate overflow-hidden border-y border-border bg-canvas">
      <SceneArt pictures={['battle']} pixels="night" pixelsAt="70%" className="absolute inset-0 -z-20" />
      <div className="absolute inset-0 -z-10 bg-linear-to-r from-canvas via-canvas/70 to-canvas/10" />
      <div
        className={`${CORE} grid gap-8 py-10 md:py-14 2xl:grid-cols-[minmax(0,32rem)_minmax(0,1fr)] 2xl:items-center 2xl:gap-16`}
      >
        <div className="flex flex-col items-start gap-4">
          <h2 id="watch" className="font-heading text-4xl leading-none font-bold text-balance sm:text-5xl">
            {t('matches:homeWatchTitle')}
          </h2>
          <p className="max-w-prose">{t('matches:homeWatchLead')}</p>
          <Button size="lg" className="h-12 px-6 text-base" render={<Link href={`/matches/${match.id}`} />}>
            <PlayIcon aria-hidden className="fill-current" />
            {t('matches:homeWatchThis')}
          </Button>
        </div>
        <figure className="flex min-w-0 flex-col gap-5 border border-border bg-canvas/90 p-4 md:p-6">
          <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 font-heading text-2xl leading-none font-semibold">
            <span className="capitalize">{match.map}</span>
            <span className="text-muted-foreground tabular-nums">{matchLength(match.turns)}</span>
          </figcaption>
          <MatchTimeline match={{ ...match, players: numberedPlayers(match.players) }} t={t} />
        </figure>
      </div>
    </section>
  )
}
