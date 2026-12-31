import type { Metadata } from 'next'
import Link from 'next/link'

import { MapPicture } from '@/components/app-matches/MapPicture'
import { MatchesPage } from '@/components/app-matches/MatchesPage'

import { sUseTranslation } from '@/i18n'
import { mapPath } from '@/lib/matches'
import { serverApi } from '@/lib/serverApi'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await sUseTranslation(['matches'])
  return { title: t('matches:mapsTitle') }
}

export default async function MapsPage() {
  const [{ t }, api] = await Promise.all([sUseTranslation(['matches']), serverApi()])
  const maps = (await api.maps()).data ?? []
  return (
    <MatchesPage heading={t('matches:mapsTitle')} description={t('matches:mapsLead')} picture="maps">
      {maps.length === 0 && <p className="text-muted-foreground">{t('matches:mapsEmpty')}</p>}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(45%,13rem),1fr))] gap-3 sm:gap-4">
        {maps.map(({ key, name, matches }) => (
          <li key={key} className="relative flex flex-col border border-border bg-card hover:border-primary">
            <MapPicture map={name} className="w-full text-6xl" />
            <div className="p-3">
              <h2 className="font-heading text-xl leading-tight font-semibold wrap-anywhere capitalize">
                <Link
                  href={mapPath(key)}
                  className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-ring"
                >
                  {name}
                </Link>
              </h2>
              <p className="text-sm text-muted-foreground tabular-nums">
                {t('matches:mapMatches', { count: matches })}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </MatchesPage>
  )
}
