'use client'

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
import type { AutoscaleInfo, IChartApi, ISeriesApi, Logical, UTCTimestamp } from 'lightweight-charts'
import { useTheme } from 'next-themes'

// The height of each chart, and of the time beneath them all.
const PANE = 148
const AXIS = 28
const RANGES = [2, 5, 10, 20]
// How much empty time stands after the end, for what is written there: a part of the whole.
const ROOM = 0.05
// A mark is shown from shortly before it.
const LEAD_SECONDS = 5

/** What everybody had, all along a match: one chart above the other over the same time, drawn by TradingView's
 *  Lightweight Charts, whose licence asks for the line beneath. Pressing a moment sends the replay player there, and
 *  where the player is stands in the charts as a line. The same numbers stand in tables, for whom a canvas says
 *  nothing. */
export function MatchCharts({ course, names, jumps }: { course: Course; names: string[]; jumps: boolean }) {
  const { t } = useClientTranslation(['matches'])
  const language = useLanguage()
  const { resolvedTheme } = useTheme()
  const holder = useRef<HTMLDivElement>(null)
  const playhead = useRef<HTMLDivElement>(null)
  const lane = useRef<HTMLDivElement>(null)
  const api = useRef<IChartApi>(undefined)
  const lines = useRef<ISeriesApi<'Line'>[][]>([])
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
    api.current?.timeScale().setVisibleLogicalRange({ from: start, to: start + wide })
  }

  useEffect(() => {
    const element = holder.current!
    let gone = false
    let at: number | undefined
    const place = () => {
      const scale = api.current?.timeScale()
      const range = scale?.getVisibleLogicalRange()
      if (!scale || !range) return
      // The library only knows where whole values stand; the first is that of `every` seconds.
      const first = Math.floor(range.from)
      const [left, right] = [0, 1].map((next) => scale.logicalToCoordinate((first + next) as Logical)!)
      const second = (right - left) / every
      const zero = left - (first + 1) * every * second
      lane.current!.style.setProperty('--zero', `${zero}px`)
      lane.current!.style.setProperty('--second', `${second}px`)
      lane.current!.style.setProperty('--gutter', `${element.clientWidth - scale.width()}px`)
      const x = at === undefined ? -1 : zero + Math.max(every, at) * second
      playhead.current!.hidden = x < 0 || x > scale.width()
      playhead.current!.style.transform = `translateX(${x}px)`
    }
    const stop = onTime((seconds) => {
      at = seconds
      place()
    })
    // Zooming by the wheel would keep the page from scrolling past charts this high, so it takes a key with it. A
    // trackpad's pinch comes as just that.
    const wheel = (event: WheelEvent) => {
      const scale = api.current?.timeScale()
      const range = scale?.getVisibleLogicalRange()
      if (!scale || !range) return
      const zooms = event.ctrlKey || event.metaKey
      if (!zooms && Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return
      event.preventDefault()
      if (zooms) {
        const middle = scale.coordinateToLogical(event.clientX - element.getBoundingClientRect().left) ?? range.from
        const by = Math.exp(Math.max(-50, Math.min(50, event.deltaY)) / 100)
        show(middle - (middle - range.from) * by, middle + (range.to - middle) * by)
      } else {
        const by = (event.deltaX / scale.width()) * (range.to - range.from)
        show(range.from + by, range.to + by)
      }
    }
    element.addEventListener('wheel', wheel, { passive: false })
    import('lightweight-charts')
      .then(({ createChart, CrosshairMode, LineSeries }) => {
        if (gone) return
        const color = (token: string) => chartColor(element, token)
        const seen = seats.map((seat) => readableColor(seat.color, hexColor(element, '--card')))
        const chart = createChart(element, {
          autoSize: true,
          layout: {
            background: { color: 'transparent' },
            textColor: color('--muted-foreground'),
            fontFamily: getComputedStyle(element).fontFamily,
            attributionLogo: false,
            panes: { enableResize: false, separatorColor: color('--border') },
          },
          grid: { vertLines: { visible: false }, horzLines: { color: color('--border') } },
          rightPriceScale: {
            borderVisible: false,
            scaleMargins: { top: 0.3, bottom: 0.06 },
            minimumWidth: 64,
            entireTextOnly: true,
          },
          timeScale: {
            borderColor: color('--border'),
            fixLeftEdge: true,
            minBarSpacing: 0.01,
            tickMarkFormatter: (time: UTCTimestamp) => matchLength(time * TURNS_A_SECOND),
          },
          localization: { timeFormatter: (time: UTCTimestamp) => matchLength(time * TURNS_A_SECOND) },
          crosshair: {
            mode: CrosshairMode.Magnet,
            horzLine: { visible: false, labelVisible: false },
            vertLine: { color: color('--muted-foreground'), labelBackgroundColor: color('--secondary') },
          },
          handleScroll: { mouseWheel: false, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
          handleScale: { mouseWheel: false, pinch: true, axisPressedMouseMove: true, axisDoubleClickReset: true },
        })
        api.current = chart
        lines.current = values.map((of, pane) =>
          of.map((amounts, index) => {
            const series = chart.addSeries(
              LineSeries,
              {
                color: seen[index],
                lineWidth: 2,
                priceLineVisible: false,
                lastValueVisible: false,
                // From nothing on, so the charts compare; a line of nothing alone would have a scale below it.
                autoscaleInfoProvider: (own: () => AutoscaleInfo | null) => ({
                  priceRange: { minValue: 0, maxValue: Math.max(1, own()?.priceRange?.maxValue ?? 0) },
                }),
                priceFormat: {
                  type: 'custom',
                  minMove: 1,
                  formatter: (value: number) => (Number.isInteger(value) ? number.format(value) : ''),
                },
              },
              pane
            )
            series.setData(
              Array.from({ length: length + room }, (_, bar) => ({
                time: ((bar + 1) * every) as UTCTimestamp,
                ...(typeof amounts[bar] === 'number' && { value: amounts[bar] }),
              }))
            )
            return series
          })
        )
        for (const pane of chart.panes()) pane.setStretchFactor(1)
        setColors(seen)
        setHidden([])
        show(0, length + room)
        chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
          // The library's own right edge is the last value, without the room after it.
          if (range && range.to > length + room) show(range.from, range.to)
          place()
        })
        place()
        chart.subscribeCrosshairMove(({ time }) =>
          setPointed(time === undefined ? undefined : (time as number) / every - 1)
        )
        if (jumps) chart.subscribeClick(({ time }) => time !== undefined && jumpTo(time as number))
      })
      // The tables still have it all.
      .catch(() => setFailed(true))
    return () => {
      gone = true
      stop()
      element.removeEventListener('wheel', wheel)
      api.current?.remove()
      api.current = undefined
    }
    // Drawn anew for another theme; the rest is made anew at every render and does the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, resolvedTheme])

  const zoom = (by: number) => {
    const range = api.current?.timeScale().getVisibleLogicalRange()
    if (!range) return
    const [middle, half] = [(range.from + range.to) / 2, ((range.to - range.from) / 2) * by]
    show(middle - half, middle + half)
  }
  const toggle = (index: number) => {
    const hides = !hidden.includes(index)
    for (const pane of lines.current) pane[index].applyOptions({ visible: !hides })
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
                const from = api.current?.timeScale().getVisibleLogicalRange()?.from ?? 0
                show(from, from + (minutes * 60) / every)
              }}
            >
              {t('matches:chartMinutesShort', { minutes })}
            </Button>
          ))}
          <Button size="sm" variant="ghost" onClick={() => show(0, length + room)}>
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
          names={{ side: 'right', className: 'w-(--gutter) pl-2', colorOnly: true }}
          reach={MEASURES.length * PANE}
          onPick={jumps ? ({ at }) => jumpTo(Math.max(1, at - LEAD_SECONDS)) : undefined}
        />
      </div>
      {!failed && (
        <div aria-hidden className="relative" style={{ height: MEASURES.length * PANE + AXIS }}>
          <div ref={holder} className={cn('absolute inset-0', jumps && 'cursor-pointer')} />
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
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <details className="min-w-0 grow">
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
          <a href="https://www.tradingview.com/" className="underline-offset-4 hover:underline">
            TradingView Lightweight Charts™, © 2025 TradingView, Inc.
          </a>
        </div>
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
