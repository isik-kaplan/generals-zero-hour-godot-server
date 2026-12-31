import { gamePicture } from '@/lib/gamePictures'
import { cn } from '@/lib/utils'

/** A side's emblem where this site has the game's, or our own drawing. Its name stands beside it. */
export function SideArt({ side, className }: { side: 'usa' | 'china' | 'gla'; className?: string }) {
  const emblem = gamePicture(`emblems/${side}`)
  return (
    // eslint-disable-next-line @next/next/no-img-element -- served as it is.
    <img
      src={emblem ?? `/pictures/side-${side}.webp`}
      alt=""
      className={cn('object-contain', !emblem && '[image-rendering:pixelated]', className)}
    />
  )
}
