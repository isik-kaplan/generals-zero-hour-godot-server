import type React from 'react'

import { PageTitle } from '@/components/app/PageTitle'
import { type Unit, Units } from '@/components/app/Units'

/** What keeps a page's content together in the middle of a wide window. */
export const CORE = 'mx-auto w-full max-w-[90rem] px-4 md:px-8'

// Who stands beside the title of each kind of page.
const UNITS: Record<string, (Unit | `<${Unit}`)[]> = {
  matches: ['tank_battle', '<tank_light'],
  leaderboard: ['tank_heavy'],
  maps: ['humvee', 'dozer'],
  player: ['pickup', 'buggy'],
  statistics: ['launcher'],
}

/** A page of the public site: PageTitle's parts, with `heading` for its text, with a few units beside it; `portrait`
 *  stands before the title. */
export function MatchesPage({
  heading,
  picture = 'matches',
  portrait,
  children,
  ...title
}: {
  heading: React.ReactNode
  picture?: 'matches' | 'leaderboard' | 'maps' | 'player' | 'statistics'
  portrait?: string
} & React.ComponentProps<typeof PageTitle>) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-border [&_h1]:text-2xl [&_h1]:leading-none [&_h1]:font-bold [&_h1]:capitalize">
        <div className={`${CORE} flex items-end gap-5 pt-5`}>
          <div className="flex min-w-0 grow items-center gap-4 pb-5">
            {portrait && (
              // eslint-disable-next-line @next/next/no-img-element -- served as it is.
              <img src={portrait} alt="" className="size-16 shrink-0 border border-border object-cover" />
            )}
            <div className="min-w-0 grow">
              <PageTitle {...title}>{heading}</PageTitle>
            </div>
          </div>
          <Units units={UNITS[picture]} className="max-md:hidden" />
        </div>
      </header>
      <div className={`${CORE} flex flex-1 flex-col gap-6 py-6`}>{children}</div>
    </div>
  )
}
