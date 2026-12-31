import Link from 'next/link'

import type { Translate } from '@/i18n/config'
import { mapPath } from '@/lib/matches'

import type { ApiType } from '@coldwake-server/api'

import { MapPicture } from './MapPicture'

/** Maps and how many matches each has seen, one beneath the other. */
export function MapList({ maps, t }: { maps: ApiType<'PlayedMap'>[]; t: Translate }) {
  return (
    <ol className="border border-border bg-card">
      {maps.map(({ key, name, matches }) => (
        <li
          key={key}
          className="relative flex items-center gap-3 border-b border-border p-2 pr-3 last:border-b-0 hover:bg-muted"
        >
          <MapPicture map={name} className="w-9 text-base" />
          <Link
            href={mapPath(key)}
            className="min-w-0 grow font-semibold wrap-anywhere capitalize outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
          >
            {name}
          </Link>
          <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
            {t('matches:mapMatches', { count: matches })}
          </span>
        </li>
      ))}
    </ol>
  )
}
