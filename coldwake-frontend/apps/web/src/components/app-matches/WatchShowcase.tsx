import Link from 'next/link'

import { PlayIcon } from 'lucide-react'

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
    <section aria-labelledby="watch" className="border-b border-border">
      <div className={`${CORE} grid gap-6 py-8 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:items-center xl:gap-10`}>
        <div className="flex flex-col items-start gap-3">
          <h2 id="watch" className="font-heading text-xl leading-tight font-bold text-balance">
            {t('matches:homeWatchTitle')}
          </h2>
          <p className="max-w-prose text-sm text-muted-foreground">{t('matches:homeWatchLead')}</p>
          <Button render={<Link href={`/matches/${match.id}`} />}>
            <PlayIcon aria-hidden className="fill-current" />
            {t('matches:homeWatchThis')}
          </Button>
        </div>
        <figure className="flex min-w-0 flex-col gap-4 border border-border bg-card p-4">
          <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 font-heading text-lg leading-none font-semibold">
            <span className="capitalize">{match.map}</span>
            <span className="text-muted-foreground tabular-nums">{matchLength(match.turns)}</span>
          </figcaption>
          <MatchTimeline match={{ ...match, players: numberedPlayers(match.players) }} t={t} />
        </figure>
      </div>
    </section>
  )
}
