import type React from 'react'

import { SceneArt } from '@/components/app/SceneArt'

import type { Translate } from '@/i18n/config'
import { gamePicture } from '@/lib/gamePictures'

import { MatchRows } from './MatchRows'

const SCENE = 'scenes/soldier'

/** Matches by day, as MatchRows shows them, or a picture and `empty` where there is none. */
export function MatchList({
  empty,
  t,
  ...rows
}: { empty?: string; t: Translate } & React.ComponentProps<typeof MatchRows>) {
  if (rows.matches.length > 0) return <MatchRows {...rows} />
  const said = empty ?? t('matches:matchesEmpty')
  if (gamePicture(SCENE)) {
    return (
      <div className="dusk relative isolate flex min-h-56 items-center overflow-hidden border border-border bg-canvas p-6 md:min-h-72 md:p-10">
        <SceneArt pictures={[SCENE]} at="50% 12%" pixels="night" className="absolute inset-0 -z-20" />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-canvas via-canvas/85 via-45% to-transparent" />
        <p className="max-w-xs font-heading text-2xl leading-tight font-semibold">{said}</p>
      </div>
    )
  }
  return (
    <div className="flex flex-col items-center gap-4 border border-border bg-card p-10 text-center text-muted-foreground">
      {/* eslint-disable-next-line @next/next/no-img-element -- served as it is. */}
      <img src="/pictures/empty.webp" alt="" width={288} height={144} className="[image-rendering:pixelated]" />
      <p>{said}</p>
    </div>
  )
}
