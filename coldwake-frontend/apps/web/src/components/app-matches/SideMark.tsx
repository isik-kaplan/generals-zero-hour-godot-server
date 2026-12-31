import { factionName, sideOf } from '@/lib/matches'
import { cn } from '@/lib/utils'

// Our own shapes, so the sides differ by more than colour. Not the game's emblems, which are EA's.
const SHAPES = {
  usa: { path: 'M8 1 15 8v6L8 8l-7 6V8Z', color: 'text-usa' },
  china: { path: 'M8 1 15 8 8 15 1 8Z', color: 'text-china' },
  gla: { path: 'M1 14 8 2l7 12H10L8 10l-2 4Z', color: 'text-gla' },
}

/** The side's shape alone, in its colour; what somebody played is its tooltip, and read out. */
export function SideIcon({ faction, className }: { faction: string; className?: string }) {
  const side = sideOf(faction)
  return (
    <span title={factionName(faction)} className={cn('inline-flex shrink-0', side && SHAPES[side].color, className)}>
      <svg viewBox="0 0 16 16" aria-hidden className="size-3 fill-current">
        {side ? <path d={SHAPES[side].path} /> : <circle cx="8" cy="8" r="5" />}
      </svg>
      <span className="sr-only">{factionName(faction)}</span>
    </span>
  )
}

/** What somebody played: the side's shape in its colour, and the faction in words. */
export function SideMark({ faction, className }: { faction: string; className?: string }) {
  const side = sideOf(faction)
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      {side && (
        <svg viewBox="0 0 16 16" aria-hidden className={cn('size-3 shrink-0 fill-current', SHAPES[side].color)}>
          <path d={SHAPES[side].path} />
        </svg>
      )}
      {factionName(faction)}
    </span>
  )
}
