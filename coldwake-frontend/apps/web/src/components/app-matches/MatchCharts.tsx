'use client'

import 'uplot/dist/uPlot.min.css'

import { useEffect, useMemo, useRef, useState } from 'react'

import { MinusIcon, PlusIcon } from 'lucide-react'

import { ListTable } from '@/components/app/ListTable'
import { Button } from '@/components/base/button'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/base/table'

import { useClientTranslation } from '@/i18n/client'
import { useLanguage } from '@/lib/LanguageContext'
import { chartColor, hexColor } from '@/lib/chartColor'
import { type Course, INCOME_MINUTES, MEASURES, valuesOf } from '@/lib/matchCourse'
import { TURNS_A_SECOND, matchLength } from '@/lib/matches'
import { momentsOf } from '@/lib/moments'
import { readableColor } from '@/lib/readableColor'
import { jumpTo, onTime } from '@/lib/replayJump'
import { cn } from '@/lib/utils'

import { MomentLegend, MomentRows } from './Moments'
import { GUTTER, plotOptions } from './plot'
import { useTheme } from 'next-themes'
import type uPlot from 'uplot'

// The height of each chart, and of the time beneath them all.
const PANE = 148
const AXIS = 28
const RANGES = [2, 5, 10, 20]
// How much empty time stands after the end, for what is written there: a part of the whole.
const ROOM = 0.05
// A mark is shown from shortly before it.
const LEAD_SECONDS = 5

/** What everybody had, all along a match: one chart above the other over the same time. Pressing a moment sends
 *  the replay player there, and where the player is stands in the charts as a line. The same numbers stand in tables,
 *  for whom a canvas says nothing. */
export function MatchCharts({ course, names, jumps }: { course: Course; names: string[]; jumps: boolean }) {
  const { t } = useClientTranslation(['matches'])
  const language = useLanguage()
  const { resolvedTheme } = useTheme()
  const holder = useRef<HTMLDivElement>(null)
  const playhead = useRef<HTMLDivElement>(null)
  const lane = useRef<HTMLDivElement>(null)
  const plots = useRef<uPlot[]>([])
  // What part of the match is shown, by the numbers of its values; none before it is drawn.
  const range = useRef<{ from: number; to: number }>(undefined)
  const place = useRef(() => {})
  const [pointed, setPointed] = useState<number>()
  const [colors, setColors] = useState(course.seats.map(({ color }) => color))
  const [hidden, setHidden] = useState<number[]>([])
  const [failed, setFailed] = useState(false)

  const { every, seats } = course
  const values = useMemo(
    () => MEASURES.map((measure) => course.seats.map((seat) => valuesOf(seat, measure, course.every))),
    [course]
  )
  const moments = useMemo(() => momentsOf(course), [course])
  const length = Math.max(...seats.map(({ army }) => army.length))
  const room = Math.ceil(length * ROOM)
  const number = new Intl.NumberFormat(language)
  const clock = (index: number) => matchLength((index + 1) * every * TURNS_A_SECOND)
  const titles = {
    army: t('matches:chartArmy'),
    money: t('matches:chartMoney'),
    income: t('matches:chartIncome', { minutes: INCOME_MINUTES }),
    units: t('matches:chartUnits'),
    buildings: t('matches:chartBuildings'),
    destroyed: t('matches:chartDestroyed'),
    lost: t('matches:chartLost'),
    experience: t('matches:chartExperience'),
  }

  /** Shows this part of the match, by the numbers of its values. */
  const show = (from: number, to: number) => {
    const last = length + room - 1
    const wide = Math.min(last, Math.max(3, to - from))
    const start = Math.min(last - wide, Math.max(0, from))
    range.current = { from: start, to: start + wide }
    const [min, max] = [(start + 1) * every, (start + wide + 1) * every]
    for (const plot of plots.current) plot.setScale('x', { min, max })
    place.current()
  }

  useEffect(() => {
    const element = holder.current!
    let gone = false
    let at: number | undefined
    let held: { x: number; from: number; to: number } | undefined
    let dragged = false
    const width = () => element.clientWidth - GUTTER
    place.current = () => {
      if (!range.current) return
      const { from, to } = range.current
      const second = width() / ((to - from) * every)
      const zero = -(from + 1) * every * second
      lane.current!.style.setProperty('--zero', `${zero}px`)
      lane.current!.style.setProperty('--second', `${second}px`)
      const x = at === undefined ? -1 : zero + Math.max(every, at) * second
      playhead.current!.hidden = x < 0 || x > width()
      playhead.current!.style.transform = `translateX(${x}px)`
    }
    const stop = onTime((seconds) => {
      at = seconds
      place.current()
    })
    /** The number of the value nearest to the pointer, unless nothing is there. */
    const under = (event: MouseEvent) => {
      if (!range.current) return
      const x = event.clientX - element.getBoundingClientRect().left
      const { from, to } = range.current
      const bar = Math.round(from + (x / width()) * (to - from))
      return x <= width() && bar >= 0 && bar < length ? bar : undefined
    }
    // Zooming by the wheel would keep the page from scrolling past charts this high, so it takes a key with it. A
    // trackpad's pinch comes as just that.
    const wheel = (event: WheelEvent) => {
      if (!range.current) return
      const { from, to } = range.current
      const zooms = event.ctrlKey || event.metaKey
      if (!zooms && Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return
      event.preventDefault()
      if (zooms) {
        const x = Math.max(0, event.clientX - element.getBoundingClientRect().left)
        const middle = from + (x / width()) * (to - from)
        const by = Math.exp(Math.max(-50, Math.min(50, event.deltaY)) / 100)
        show(middle - (middle - from) * by, middle + (to - middle) * by)
      } else {
        const by = (event.deltaX / width()) * (to - from)
        show(from + by, to + by)
      }
    }
    const down = (event: PointerEvent) => {
      dragged = false
      held = range.current && { x: event.clientX, ...range.current }
    }
    const move = (event: PointerEvent) => {
      setPointed(under(event))
      if (!held || !event.buttons) return
      const by = event.clientX - held.x
      // A hand is never quite still when it presses.
      if (!dragged && Math.abs(by) < 5) return
      dragged = true
      const bars = (by / width()) * (held.to - held.from)
      show(held.from - bars, held.to - bars)
    }
    const leave = () => setPointed(undefined)
    const press = (event: MouseEvent) => {
      const bar = under(event)
      if (jumps && !dragged && bar !== undefined) jumpTo((bar + 1) * every)
    }
    element.addEventListener('wheel', wheel, { passive: false })
    element.addEventListener('pointerdown', down)
    element.addEventListener('pointermove', move)
    element.addEventListener('pointerleave', leave)
    element.addEventListener('click', press)
    const height = (pane: number) => PANE + (pane === MEASURES.length - 1 ? AXIS : 0)
    const resized = new ResizeObserver(() => {
      plots.current.forEach((plot, pane) => plot.setSize({ width: element.clientWidth, height: height(pane) }))
      place.current()
    })
    import('uplot')
      .then(({ default: Plot }) => {
        if (gone) return
        const seen = seats.map((seat) => readableColor(seat.color, hexColor(element, '--card')))
        const times = Array.from({ length }, (_, bar) => (bar + 1) * every)
        const color = (token: string) => chartColor(element, token)
        const common = plotOptions(element, color, (value) => number.format(value))
        const [x, y] = common.axes
        plots.current = values.map(
          (of, pane) =>
            new Plot(
              {
                ...common,
                width: element.clientWidth,
                height: height(pane),
                cursor: { ...common.cursor, sync: { key: 'match' } },
                scales: {
                  x: { time: false },
                  // From nothing on, so the charts compare, and with room for what is written above the lines.
                  y: { range: (_, _min, max) => [0, Math.max(1, max ?? 0) / 0.7] },
                },
                axes: [
                  {
                    ...x,
                    show: pane === values.length - 1,
                    incrs: [10, 30, 60, 120, 300, 600, 1200],
                    values: (_, splits) => splits.map((seconds) => matchLength(seconds * TURNS_A_SECOND)),
                  },
                  // The next chart's top would cut the nought in half, and the line below stands for it.
                  { ...y, filter: (_, splits) => splits.map((value) => (value === 0 ? null : value)) },
                ],
                series: [{}, ...seen.map((stroke) => ({ stroke, width: 2, points: { show: false } }))],
              },
              [times, ...of.map((amounts) => times.map((_, bar) => amounts[bar] ?? null))],
              element
            )
        )
        setColors(seen)
        setHidden([])
        show(0, length + room)
        resized.observe(element)
      })
      // The tables still have it all.
      .catch(() => setFailed(true))
    return () => {
      gone = true
      stop()
      resized.disconnect()
      element.removeEventListener('wheel', wheel)
      element.removeEventListener('pointerdown', down)
      element.removeEventListener('pointermove', move)
      element.removeEventListener('pointerleave', leave)
      element.removeEventListener('click', press)
      for (const plot of plots.current) plot.destroy()
      plots.current = []
      range.current = undefined
    }
    // Drawn anew for another theme; the rest is made anew at every render and does the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, resolvedTheme])

  const zoom = (by: number) => {
    if (!range.current) return
    const { from, to } = range.current
    const [middle, half] = [(from + to) / 2, ((to - from) / 2) * by]
    show(middle - half, middle + half)
  }
  const toggle = (index: number) => {
    const hides = !hidden.includes(index)
    for (const plot of plots.current) plot.setSeries(index + 1, { show: !hides })
    setHidden(hides ? [...hidden, index] : hidden.filter((each) => each !== index))
  }
  const shownAt = Math.min(pointed ?? length, length - 1)
  const swatch = (index: number) => (
    <span aria-hidden className="size-2.5 shrink-0" style={{ background: colors[index] }} />
  )

  return (
    <figure aria-label={t('matches:charts')} className="flex min-w-0 flex-col">
      <div className="top-0 z-10 sm:sticky flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-card px-4 py-2 text-sm">
        <div role="group" aria-label={t('matches:chartPlayers')} className="-ml-2 flex flex-wrap items-center">
          {names.map((name, index) => (
            <Button
              key={seats[index].seat}
              size="sm"
              variant="ghost"
              aria-pressed={!hidden.includes(index)}
              disabled={failed}
              onClick={() => toggle(index)}
              className={cn(hidden.includes(index) && 'text-muted-foreground line-through')}
            >
              {swatch(index)}
              {name}
            </Button>
          ))}
        </div>
        <MomentLegend moments={moments} />
        <strong className="ml-auto tabular-nums">{clock(shownAt)}</strong>
        <div role="group" aria-label={t('matches:chartRange')} className="flex items-center">
          {RANGES.filter((minutes) => minutes * 60 < length * every).map((minutes) => (
            <Button
              key={minutes}
              size="sm"
              variant="ghost"
              aria-label={t('matches:chartMinutes', { count: minutes })}
              onClick={() => {
                const from = range.current?.from
                if (from !== undefined) show(from, from + (minutes * 60) / every)
              }}
            >
              {t('matches:chartMinutesShort', { minutes })}
            </Button>
          ))}
          <Button size="sm" variant="ghost" onClick={() => range.current && show(0, length + room)}>
            {t('matches:chartWhole')}
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label={t('matches:chartCloser')} onClick={() => zoom(0.5)}>
            <PlusIcon aria-hidden />
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label={t('matches:chartFarther')} onClick={() => zoom(2)}>
            <MinusIcon aria-hidden />
          </Button>
        </div>
      </div>
      <div ref={lane} hidden={failed} className="border-b border-border pt-1 empty:hidden">
        <MomentRows
          moments={moments.filter(({ seat }) => !hidden.some((index) => seats[index].seat === seat))}
          seats={seats.map(({ seat }, index) => ({ seat, name: names[index], color: colors[index] }))}
          names={{ side: 'right', className: 'w-16 pl-2', colorOnly: true }}
          reach={MEASURES.length * PANE}
          onPick={jumps ? ({ at }) => jumpTo(Math.max(1, at - LEAD_SECONDS)) : undefined}
        />
      </div>
      {!failed && (
        <div aria-hidden className="relative" style={{ height: MEASURES.length * PANE + AXIS }}>
          <div ref={holder} className={cn('absolute inset-0 touch-pan-y select-none', jumps && 'cursor-pointer')} />
          <div
            ref={playhead}
            hidden
            className="pointer-events-none absolute top-0 left-0 z-5 w-0.5 bg-primary"
            style={{ bottom: AXIS }}
          />
          {MEASURES.map((measure, pane) => (
            <p
              key={measure}
              style={{ top: pane * PANE }}
              className="pointer-events-none absolute left-4 z-5 flex max-w-[calc(100%-6rem)] flex-wrap items-baseline gap-x-3 pt-2 text-xs tabular-nums"
            >
              <span className="bg-card pr-1 font-heading text-base leading-none font-semibold">{titles[measure]}</span>
              {names.map(
                (_, index) =>
                  !hidden.includes(index) && (
                    <span key={index} className="flex items-center gap-1 bg-card">
                      {swatch(index)}
                      {said(values[pane][index][shownAt])}
                    </span>
                  )
              )}
            </p>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-2 border-t border-border p-4 text-xs text-muted-foreground">
        <p>{t(jumps ? 'matches:chartsHintJump' : 'matches:chartsHint')}</p>
        <details className="min-w-0">
          <summary className="cursor-pointer">{t('matches:chartTable')}</summary>
          <div className="mt-2 flex flex-col gap-4 text-foreground">
            {MEASURES.map((measure, pane) => (
              <section key={measure} aria-label={titles[measure]} className="flex flex-col gap-1">
                <h3 className="font-heading text-base font-semibold">{titles[measure]}</h3>
                <div className="max-h-72 overflow-auto border border-border">
                  <ListTable rows={length} empty={null}>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('matches:columnTime')}</TableHead>
                        {names.map((name, index) => (
                          <TableHead key={index} className="text-right">
                            {name}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody className="tabular-nums">
                      {everyMinute(length, every).map((bar) => (
                        <TableRow key={bar}>
                          <TableCell>{clock(bar)}</TableCell>
                          {names.map((_, index) => (
                            <TableCell key={index} className="text-right">
                              {said(values[pane][index][bar])}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </ListTable>
                </div>
              </section>
            ))}
          </div>
        </details>
      </div>
    </figure>
  )

  function said(value: number | null | undefined): string {
    return typeof value === 'number' ? number.format(value) : '–'
  }
}

/** The values at each full minute, and the last. */
function everyMinute(length: number, every: number): number[] {
  const bars = Array.from({ length }, (_, bar) => bar)
  return bars.filter((bar) => ((bar + 1) * every) % 60 < every || bar === length - 1)
}
