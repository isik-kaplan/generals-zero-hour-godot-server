import { gamePicture } from '@/lib/gamePictures'
import { sideOf } from '@/lib/matches'
import { cn } from '@/lib/utils'

import { SideArt } from './SideArt'

/** Whom somebody played: the general's portrait where this site has it, else the side's emblem. The name stands beside
 *  it. */
export function FactionArt({ faction, className }: { faction: string; className?: string }) {
  const portrait = gamePicture(`generals/${faction}`)
  const side = sideOf(faction)
  return (
    <span aria-hidden className={cn('grid shrink-0 place-items-center overflow-hidden bg-secondary', className)}>
      {portrait ? (
        // eslint-disable-next-line @next/next/no-img-element -- served as it is.
        <img src={portrait} alt="" loading="lazy" className="size-full object-cover object-top" />
      ) : (
        side && <SideArt side={side} className="size-full p-0.5" />
      )}
    </span>
  )
}
