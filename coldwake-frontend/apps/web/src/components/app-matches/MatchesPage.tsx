import type React from 'react'

import { PageTitle } from '@/components/app/PageTitle'
import { SceneArt } from '@/components/app/SceneArt'

/** What keeps a page's content together in the middle of a wide window. */
export const CORE = 'mx-auto w-full max-w-[90rem] px-4 md:px-8'

// The game's own art behind each kind of page, and what part of it a wide window keeps.
const SCENES = {
  matches: { scene: 'village', at: '50% 38%' },
  leaderboard: { scene: 'generals', at: '100% 12%' },
  maps: { scene: 'world', at: '50% 45%' },
  player: { scene: 'soldier', at: '50% 12%' },
  statistics: { scene: 'bombers', at: '50% 40%' },
}

/** A page of the public site: PageTitle's parts, with `heading` for its text, over a picture; `scene` names another one
 *  than its kind's, and `portrait` stands before the title. */
export function MatchesPage({
  heading,
  picture = 'matches',
  scene,
  portrait,
  children,
  ...title
}: {
  heading: React.ReactNode
  picture?: 'matches' | 'leaderboard' | 'maps' | 'player' | 'statistics'
  scene?: string | null
  portrait?: string
} & React.ComponentProps<typeof PageTitle>) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="dusk relative isolate overflow-hidden border-b border-border bg-canvas [&_h1]:text-4xl [&_h1]:leading-none [&_h1]:font-bold [&_h1]:capitalize sm:[&_h1]:text-5xl">
        <SceneArt
          pictures={[`scenes/${scene ?? SCENES[picture].scene}`]}
          at={SCENES[picture].at}
          pixels={picture}
          pixelsUp="75%"
          className="absolute inset-0 -z-20"
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-canvas via-canvas/85 via-45% to-canvas/5 max-md:to-canvas/65" />
        <div className={`${CORE} flex min-h-36 items-center gap-5 py-6 md:min-h-56`}>
          {portrait && (
            // eslint-disable-next-line @next/next/no-img-element -- served as it is.
            <img src={portrait} alt="" className="size-24 shrink-0 border border-border object-cover md:size-32" />
          )}
          <div className="min-w-0 grow">
            <PageTitle {...title}>{heading}</PageTitle>
          </div>
        </div>
      </header>
      <div className={`${CORE} flex flex-1 flex-col gap-6 py-6`}>{children}</div>
    </div>
  )
}
