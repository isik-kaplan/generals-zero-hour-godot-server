import { PixelArt } from '@/components/app/PixelArt'

import { gamePicture } from '@/lib/gamePictures'
import { cn } from '@/lib/utils'

/** The game's own art behind something, where this site has it: the first of `pictures` there is. Else our own pixel
 *  art, so the two never stand together. It says nothing the page doesn't. `at` is what part of it stays in sight. */
export function SceneArt({
  pictures,
  at = '50% 40%',
  pixels,
  pixelsAt,
  pixelsUp,
  className,
}: {
  pictures: string[]
  at?: string
  pixels: string
  pixelsAt?: string
  pixelsUp?: string
  className?: string
}) {
  const picture = pictures.map((name) => gamePicture(name)).find(Boolean)
  if (!picture) return <PixelArt name={pixels} at={pixelsAt} up={pixelsUp} className={className} />
  return (
    // eslint-disable-next-line @next/next/no-img-element -- served as it is.
    <img
      src={picture}
      alt=""
      fetchPriority="high"
      className={cn('size-full object-cover', className)}
      style={{ objectPosition: at }}
    />
  )
}
