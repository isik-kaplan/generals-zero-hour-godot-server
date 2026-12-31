import { cn } from '@/lib/utils'

import { SPRITES } from './sprites'

export type Unit = keyof typeof SPRITES

/** Our own small pixel art units, from public/pictures/units, standing in a row on whatever line is below them. They
 *  say nothing the page doesn't. `scale` is how many pixels of the screen one of theirs takes; a unit after a `<` looks
 *  to the left. */
export function Units({
  units,
  scale = 2,
  className,
}: {
  units: (Unit | `<${Unit}`)[]
  scale?: number
  className?: string
}) {
  return (
    <div aria-hidden className={cn('flex items-end gap-4', className)}>
      {units.map((entry, at) => {
        const unit = entry.replace('<', '') as Unit
        const [width, height] = SPRITES[unit]
        return (
          // eslint-disable-next-line @next/next/no-img-element -- served as it is, pixel by pixel.
          <img
            key={at}
            src={`/pictures/units/${unit}.png`}
            alt=""
            width={width * scale}
            height={height * scale}
            className={cn('max-w-none shrink-0 [image-rendering:pixelated]', entry.startsWith('<') && '-scale-x-100')}
          />
        )
      })}
    </div>
  )
}
