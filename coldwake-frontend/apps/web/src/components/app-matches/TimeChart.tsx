'use client'

import 'uplot/dist/uPlot.min.css'

import { useEffect, useRef, useState } from 'react'

import { ListTable } from '@/components/app/ListTable'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/base/table'

import { useClientTranslation } from '@/i18n/client'
import { useLanguage } from '@/lib/LanguageContext'
import { chartColor } from '@/lib/chartColor'
import { TURNS_A_SECOND, matchLength } from '@/lib/matches'
import { jumpTo } from '@/lib/replayJump'
import { cn } from '@/lib/utils'

import { plotOptions } from './plot'
import { useTheme } from 'next-themes'
import type uPlot from 'uplot'

/** One line. `at` is seconds, of the match or of the calendar; null leaves a gap. `color` names a variable of the
 *  stylesheet. */
export type Line = { name: string; color: string; points: { at: number; value: number | null }[] }
export type ChartMark = { line: number; at: number; text: string }

// One and the same at every render, or the chart would be drawn anew each time.
const NONE: ChartMark[] = []

/** Values over time. A canvas says nothing to a screen reader or the keyboard, so the same numbers stand in a table. With `jumps`, pressing a moment
 *  sends the replay player on this page there. */
export function TimeChart({
  label,
  time,
  lines,
  marks = NONE,
  bars = false,
  percent = false,
  jumps = false,
  className = 'h-64',
}: {
  label: string
  /** The heading of the table's first column. */
  time: string
  lines: Line[]
  marks?: ChartMark[]
  bars?: boolean
  percent?: boolean
  /** The times are of a match, not of the calendar. */
  jumps?: boolean
  className?: string
}) {
  const { t } = useClientTranslation(['matches'])
  const language = useLanguage()
  const { resolvedTheme } = useTheme()
  const holder = useRef<HTMLDivElement>(null)
  const [pointed, setPointed] = useState<number>()
  const [failed, setFailed] = useState(false)

  const day = new Intl.DateTimeFormat(language, { month: 'short', day: 'numeric', timeZone: 'UTC' })
  const clock = (at: number) => (jumps ? matchLength(at * TURNS_A_SECOND) : day.format(at * 1000))
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 0 })
  const amount = (value: number) => number.format(value) + (percent ? '%' : '')

  const valueAt = (line: Line, at?: number) => line.points.find((point) => point.at === at)?.value ?? null
  const times = [...new Set(lines.flatMap(({ points }) => points.map(({ at }) => at)))].sort((a, b) => a - b)

  useEffect(() => {
    const element = holder.current!
    let plot: uPlot | undefined
    let gone = false
    let at: number | undefined
    const press = () => at !== undefined && jumpTo(at)
    const size = () => ({ width: element.clientWidth, height: element.clientHeight })
    const resized = new ResizeObserver(() => plot?.setSize(size()))
    import('uplot')
      .then(({ default: Plot }) => {
        if (gone) return
        const color = (token: string) => chartColor(element, token)
        const common = plotOptions(element, color, amount)
        const [x, y] = common.axes
        // Bars stand half beside their time, and a single time needs some room of its own.
        const beside = bars || times.length < 2 ? ((times[1] ?? times[0] + 2) - times[0]) / 2 : 0
        plot = new Plot(
          {
            ...common,
            ...size(),
            padding: [16, 0, 0, 24],
            scales: {
              x: { time: false, range: (_, min, max) => [min - beside, max + beside] },
              y: bars ? { range: (_, _min, max) => [0, Math.max(1, max)] } : {},
            },
            axes: [
              {
                ...x,
                // Names real times only, as many as there is room for.
                splits: (self) => {
                  const every = Math.ceil(times.length / Math.max(1, Math.floor(self.width / 90)))
                  return times.filter((_, index) => index % every === 0)
                },
                values: (_, splits) => splits.map(clock),
              },
              y,
            ],
            series: [
              {},
              ...lines.map((line) => ({
                stroke: color(line.color),
                width: 2,
                ...(bars && { fill: color(line.color), width: 0, paths: Plot.paths.bars!({ size: [0.9, 60] }) }),
                ...(bars && { points: { show: false } }),
              })),
            ],
            hooks: {
              setCursor: [
                ({ cursor }) => {
                  at = typeof cursor.idx === 'number' && cursor.left! >= 0 ? times[cursor.idx] : undefined
                  setPointed(at)
                },
              ],
              draw: [
                (self) => {
                  self.ctx.save()
                  self.ctx.font = `${12 * devicePixelRatio}px ${getComputedStyle(element).fontFamily}`
                  self.ctx.textAlign = 'center'
                  for (const mark of marks) {
                    const value = valueAt(lines[mark.line], mark.at)
                    if (value === null) continue
                    self.ctx.fillStyle = color(lines[mark.line].color)
                    const [left, top] = [self.valToPos(mark.at, 'x', true), self.valToPos(value, 'y', true)]
                    self.ctx.fillText(mark.text, left, top - 8 * devicePixelRatio)
                  }
                  self.ctx.restore()
                },
              ],
            },
          },
          [times, ...lines.map((line) => times.map((time) => valueAt(line, time)))],
          element
        )
        resized.observe(element)
        if (jumps) element.addEventListener('click', press)
      })
      // The table still has it all.
      .catch(() => setFailed(true))
    return () => {
      gone = true
      resized.disconnect()
      element.removeEventListener('click', press)
      plot?.destroy()
    }
    // Drawn anew for new numbers or another theme; the rest is made anew at every render and does the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, marks, resolvedTheme])

  return (
    <figure className="flex min-w-0 flex-col gap-2 p-4">
      <figcaption className="sr-only">{label}</figcaption>
      <p className="flex min-h-5 flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums">
        {pointed !== undefined && <strong>{clock(pointed)}</strong>}
        {lines.map((line) => {
          const value = valueAt(line, pointed)
          return (
            <span key={line.name} className="flex items-center gap-1.5">
              <span aria-hidden className="h-0.5 w-4" style={{ background: `var(${line.color})` }} />
              {line.name}
              {value !== null && <strong>{amount(value)}</strong>}
            </span>
          )
        })}
      </p>
      {!failed && <div ref={holder} aria-hidden className={cn('w-full', jumps && 'cursor-pointer', className)} />}
      <details className="min-w-0 text-xs text-muted-foreground">
        <summary className="cursor-pointer">{t('matches:chartTable')}</summary>
        <div className="mt-2 max-h-80 overflow-auto border border-border text-foreground">
          <ListTable rows={times.length} empty={null}>
            <TableHeader>
              <TableRow>
                <TableHead>{time}</TableHead>
                {lines.map(({ name }) => (
                  <TableHead key={name} className="text-right">
                    {name}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {times.map((at) => (
                <TableRow key={at}>
                  <TableCell>{clock(at)}</TableCell>
                  {lines.map((line) => {
                    const value = valueAt(line, at)
                    return (
                      <TableCell key={line.name} className="text-right">
                        {value === null ? '–' : amount(value)}
                      </TableCell>
                    )
                  })}
                </TableRow>
              ))}
            </TableBody>
          </ListTable>
        </div>
      </details>
    </figure>
  )
}
