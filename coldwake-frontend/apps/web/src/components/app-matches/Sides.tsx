import Link from 'next/link'

import type { Translate } from '@/i18n/config'

import type { ApiType } from '@coldwake-server/api'

import { SideArt } from './SideArt'
import { LEAST_FOR_A_RATE, SIDE_NAMES } from './SideShares'

/** The three sides, each leading to the matches it was played in. */
export function Sides({ sides, t }: { sides: ApiType<'SideRecord'>[]; t: Translate }) {
  return (
    <ul className="grid border-t border-l border-border bg-card sm:grid-cols-3">
      {sides.map(({ side, played, won }) => (
        <li
          key={side}
          className="worn relative flex items-center gap-4 border-r border-b border-border p-4 hover:bg-muted md:p-5"
        >
          <SideArt side={side} className="h-20 w-24 shrink-0 md:h-24" />
          <div className="min-w-0">
            <Link
              href={`/matches?side=${side}`}
              className="font-heading text-3xl leading-none font-bold outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
            >
              {SIDE_NAMES[side]}
            </Link>
            <p className="text-sm text-muted-foreground tabular-nums">{t('matches:sidePlayed', { count: played })}</p>
            {played >= LEAST_FOR_A_RATE && (
              <p className="text-sm tabular-nums">{t('matches:sideWon', { rate: Math.round((100 * won) / played) })}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
