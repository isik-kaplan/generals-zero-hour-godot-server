import Link from 'next/link'

import type { Translate } from '@/i18n/config'
import { cn } from '@/lib/utils'

import type { ApiType } from '@coldwake-server/api'

/** The first players by rating, each row leading to their page. */
export function Leaders({ ratings, t }: { ratings: ApiType<'Rating'>[]; t: Translate }) {
  return (
    <ol className="border border-border bg-card">
      {ratings.map((rating, index) => (
        <li
          key={rating.id}
          className="relative grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-3 py-2.5 last:border-b-0 hover:bg-muted"
        >
          <span className="font-heading text-2xl leading-none font-semibold text-muted-foreground tabular-nums">
            {index + 1}
          </span>
          <span className="min-w-0">
            <Link
              href={`/players/${rating.user}`}
              className="font-semibold wrap-anywhere outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
            >
              {rating.username}
            </Link>
            <span className="block text-xs text-muted-foreground tabular-nums">
              {t('matches:record', { won: rating.wins, lost: rating.losses })}
            </span>
          </span>
          <span
            className={cn(
              'font-heading text-2xl leading-none font-bold tabular-nums',
              index === 0 && 'text-3xl text-primary-ink'
            )}
          >
            <span className="sr-only">{t('matches:columnRating')} </span>
            {rating.points}
          </span>
        </li>
      ))}
    </ol>
  )
}
