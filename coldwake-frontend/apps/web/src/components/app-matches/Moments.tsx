'use client'

import { useState } from 'react'
import type React from 'react'

import { CrosshairIcon, RadiationIcon, SkullIcon, StarIcon } from 'lucide-react'

import { Button } from '@/components/base/button'

import { useClientTranslation } from '@/i18n/client'
import { TURNS_A_SECOND, matchLength } from '@/lib/matches'
import { KINDS, type Kind, type Moment } from '@/lib/moments'
import { choosePlayer, usePlayerChoices } from '@/lib/playerChoices'
import { cn } from '@/lib/utils'

// Each kind has a shape of its own beside its colour, for whoever can't tell the colours apart.
const SIGNS = {
  promotion: { Sign: StarIcon, ink: 'text-(--mark-promotion)', filled: true },
  hunt: { Sign: CrosshairIcon, ink: 'text-(--mark-hunt)', filled: false },
  superweapon: { Sign: RadiationIcon, ink: 'text-(--mark-superweapon)', filled: false },
  defeat: { Sign: SkullIcon, ink: 'text-(--mark-defeat)', filled: false },
} as const

function Mark({ kind }: { kind: Kind }) {
  const { Sign, ink, filled } = SIGNS[kind]
  return <Sign aria-hidden strokeWidth={2.25} className={cn('size-4', ink, filled && 'fill-current')} />
}

/** What each mark means; pressing one leaves its kind out, in the player and the charts alike. */
export function MomentLegend({ moments }: { moments: Moment[] }) {
  const { t } = useClientTranslation(['matches'])
  const { hidden } = usePlayerChoices()
  const labels = {
    promotion: t('matches:kindPromotion'),
    hunt: t('matches:kindHunt'),
    superweapon: t('matches:kindSuperweapon'),
    defeat: t('matches:kindDefeat'),
  }
  const kinds = KINDS.filter((kind) => moments.some((moment) => moment.kind === kind))
  if (kinds.length === 0) return null
  return (
    <div role="group" aria-label={t('matches:marksShown')} className="flex flex-wrap items-center">
      {kinds.map((kind) => {
        const off = hidden.includes(kind)
        return (
          <Button
            key={kind}
            size="sm"
            variant="ghost"
            aria-pressed={!off}
            title={kind === 'hunt' ? t('matches:kindHuntHint') : undefined}
            onClick={() => choosePlayer({ hidden: off ? hidden.filter((each) => each !== kind) : [...hidden, kind] })}
            className={cn('gap-1.5 px-2', off && 'text-muted-foreground line-through opacity-70')}
          >
            <Mark kind={kind} />
            {labels[kind]}
          </Button>
        )
      })}
    </div>
  )
}

export type Seated = { seat: number; name: string; color: string }

/** A row for each player something is marked for, over a line in their colour. The surroundings say in CSS where the
 *  match begins, `--zero`, and how wide a second is, `--second`, so a chart can move them without drawing them anew. */
export function MomentRows({
  moments,
  seats,
  names,
  onPick,
  reach = 0,
  style,
}: {
  moments: Moment[]
  seats: Seated[]
  /** On which side of the line the names stand, and what they need to fit there: their colour alone where they don't. */
  names: { side: 'left' | 'right'; className: string; colorOnly?: boolean }
  onPick?: (moment: Moment) => void
  /** How far down, in pixels, a mark pointed at draws a line. */
  reach?: number
  style?: React.CSSProperties
}) {
  const { t } = useClientTranslation(['matches'])
  const { hidden } = usePlayerChoices()
  const [told, setTold] = useState<{ text: string; x: number }>()
  const nameOf = (seat: number) => seats.find((each) => each.seat === seat)?.name
  const clock = (seconds: number) => matchLength(seconds * TURNS_A_SECOND)

  function say(moment: Moment, name: string): string {
    const at = clock(moment.at)
    if (moment.kind === 'promotion') return t('matches:markPromotion', { name, rank: moment.rank, at })
    if (moment.kind === 'superweapon') return t('matches:markSuperweapon', { name, at })
    if (moment.kind === 'defeat') return t('matches:markDefeat', { name, at })
    const other = nameOf(moment.of) ?? t('matches:deletedPlayer')
    const { count } = moment
    const ran = t('matches:markHunt', { name, other, count, at })
    const until = moment.until > moment.at ? ` ${t('matches:markHuntUntil', { at: clock(moment.until) })}` : ''
    return ran + until + (moment.last ? `. ${t('matches:markHuntLast', { other })}` : '')
  }

  const rows = seats
    .map((seated) => ({
      ...seated,
      own: moments.filter(({ seat, kind }) => seat === seated.seat && !hidden.includes(kind)),
    }))
    .filter(({ own }) => own.length > 0)
  if (rows.length === 0) return null
  const tell = (event: React.SyntheticEvent<HTMLElement>, text: string) => {
    const mark = event.currentTarget
    const around = mark.closest('[data-moments]')!.getBoundingClientRect()
    const { left, width } = mark.getBoundingClientRect()
    setTold({ text, x: left + width / 2 - around.left })
  }
  return (
    <div
      data-moments
      role="group"
      aria-label={t('matches:watchMarks')}
      style={style}
      className="relative flex flex-col"
    >
      {told && (
        <p
          aria-hidden
          style={{ left: `clamp(8.5rem, ${told.x}px, 100% - 8.5rem)` }}
          className="pointer-events-none absolute bottom-full z-20 mb-1 w-max max-w-68 -translate-x-1/2 border border-border bg-card px-2 py-1 text-center text-xs text-card-foreground"
        >
          {told.text}
        </p>
      )}
      {rows.map(({ seat, name, color, own }, row) => (
        <div key={seat} className={cn('flex h-5 items-center', names.side === 'right' && 'flex-row-reverse')}>
          <span title={name} className={cn('flex shrink-0 items-center gap-1.5 text-xs', names.className)}>
            <span aria-hidden className="size-2.5 shrink-0" style={{ background: color }} />
            <span className={names.colorOnly ? 'sr-only' : 'truncate max-sm:sr-only'}>{name}</span>
          </span>
          <div className="relative h-full min-w-0 grow overflow-x-clip">
            <span aria-hidden className="absolute inset-x-0 top-1/2 h-px opacity-60" style={{ background: color }} />
            {own.map((moment, index) => {
              const said = say(moment, name)
              return (
                <button
                  key={index}
                  type="button"
                  aria-label={said}
                  // In a player without a place to go, it only tells.
                  aria-disabled={!onPick || undefined}
                  style={{ left: `calc(var(--zero) + ${moment.at} * var(--second))`, borderColor: color }}
                  onClick={() => onPick?.(moment)}
                  onPointerEnter={(event) => tell(event, said)}
                  onPointerLeave={() => setTold(undefined)}
                  onFocus={(event) => tell(event, said)}
                  onBlur={() => setTold(undefined)}
                  className="group absolute inset-y-0 flex -translate-x-1/2 items-center border-b-2 bg-card px-px outline-none hover:z-10 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {reach > 0 && (
                    <span
                      aria-hidden
                      style={{ height: reach + 20 * (rows.length - row) }}
                      className="pointer-events-none absolute top-full left-1/2 hidden w-px bg-foreground/60 group-hover:block group-focus-visible:block"
                    />
                  )}
                  <Mark kind={moment.kind} />
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
