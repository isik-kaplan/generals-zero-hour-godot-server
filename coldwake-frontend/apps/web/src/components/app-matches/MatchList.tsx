import type React from 'react'

import { Units } from '@/components/app/Units'

import type { Translate } from '@/i18n/config'

import { MatchRows } from './MatchRows'

/** Matches by day, as MatchRows shows them, or a picture and `empty` where there is none. */
export function MatchList({
  empty,
  t,
  ...rows
}: { empty?: string; t: Translate } & React.ComponentProps<typeof MatchRows>) {
  if (rows.matches.length > 0) return <MatchRows {...rows} />
  return (
    <div className="flex flex-col items-center border border-border bg-card text-center text-muted-foreground">
      <p className="px-6 pt-10 pb-8">{empty ?? t('matches:matchesEmpty')}</p>
      <Units units={['dozer']} />
    </div>
  )
}
