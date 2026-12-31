import { gamePicture } from '@/lib/gamePictures'
import { cn } from '@/lib/utils'

/** A map's picture where this site has one, or a plate with its initials. Its name stands beside it, so it says
 *  nothing itself. */
export function MapPicture({ map, className }: { map: string; className?: string }) {
  const picture = gamePicture(`maps/${map.toLowerCase()}`)
  const initials = map
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
  return (
    <span
      aria-hidden
      className={cn(
        'worn grid aspect-square shrink-0 place-items-center overflow-hidden bg-secondary font-heading font-semibold text-muted-foreground uppercase',
        className
      )}
    >
      {picture ? (
        // eslint-disable-next-line @next/next/no-img-element -- served as it is.
        <img src={picture} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        initials
      )}
    </span>
  )
}
