import { cn } from '@/lib/utils'

// How many pixels of a screen one of a picture's own takes, the same in all of them.
const PIXEL = 3
const WIDTH = 960

/** One of our own scenes, from public/pictures, behind something: it says nothing the page doesn't. `at` and `up`
 *  are what part of it is kept in sight where there is no room for all. */
export function PixelArt({
  name,
  at = '80%',
  up = '100%',
  className,
}: {
  name: string
  at?: string
  up?: string
  className?: string
}) {
  return (
    <div
      aria-hidden
      className={cn('bg-repeat-x [image-rendering:pixelated]', className)}
      style={{
        backgroundImage: `url(/pictures/${name}.webp)`,
        backgroundSize: `${WIDTH * PIXEL}px auto`,
        backgroundPosition: `${at} ${up}`,
      }}
    />
  )
}
