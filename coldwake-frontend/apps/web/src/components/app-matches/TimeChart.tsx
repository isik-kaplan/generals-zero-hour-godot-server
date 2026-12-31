'use client'

import { useEffect, useRef, useState } from 'react'

import { ListTable } from '@/components/app/ListTable'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/base/table'

import { useClientTranslation } from '@/i18n/client'
import { useLanguage } from '@/lib/LanguageContext'
import { chartColor } from '@/lib/chartColor'
import { TURNS_A_SECOND, matchLength } from '@/lib/matches'
import { jumpTo } from '@/lib/replayJump'
import { cn } from '@/lib/utils'

import type { IChartApi, UTCTimestamp } from 'lightweight-charts'
import { useTheme } from 'next-themes'

/** One line. `at` is seconds, of the match or of the calendar; null leaves a gap. `color` names a variable of the
 *  stylesheet. */
export type Line = { name: string; color: string; points: { at: number; value: number | null }[] }
export type ChartMark = { line: number; at: number; text: string }

// One and the same at every render, or the chart would be drawn anew each time.
const NONE: ChartMark[] = []

/** Values over time, drawn by TradingView's Lightweight Charts, whose licence asks for the line beneath. A canvas says
 *  nothing to a screen reader or the keyboard, so the same numbers stand in a table. With `jumps`, pressing a moment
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

  useEffect(() => {
    const element = holder.current!
    let chart: IChartApi | undefined
    let gone = false
    const color = (token: string) => chartColor(element, token)
    import('lightweight-charts')
      .then(({ createChart, createSeriesMarkers, CrosshairMode, HistogramSeries, LineSeries }) => {
        if (gone) return
        chart = createChart(element, {
          autoSize: true,
          layout: {
            background: { color: 'transparent' },
            textColor: color('--muted-foreground'),
            fontFamily: getComputedStyle(element).fontFamily,
            attributionLogo: false,
          },
          grid: { vertLines: { visible: false }, horzLines: { color: color('--border') } },
          rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.15, bottom: bars ? 0 : 0.08 } },
          timeScale: {
            borderColor: color('--border'),
            fixLeftEdge: true,
            fixRightEdge: true,
            tickMarkFormatter: (at: UTCTimestamp) => clock(at),
          },
          localization: { timeFormatter: (at: UTCTimestamp) => clock(at) },
          crosshair: {
            mode: CrosshairMode.Magnet,
            horzLine: { visible: false, labelVisible: false },
            vertLine: { color: color('--muted-foreground'), labelBackgroundColor: color('--secondary') },
          },
          // The page scrolls, not the chart: it always shows the whole time.
          handleScroll: false,
          handleScale: false,
        })
        for (const [index, line] of lines.entries()) {
          const options = {
            color: color(line.color),
            priceLineVisible: false,
            lastValueVisible: false,
            // Nothing drawn here has halves, so its scale names none.
            priceFormat: {
              type: 'custom' as const,
              minMove: 1,
              formatter: (value: number) => (Number.isInteger(value) ? amount(value) : ''),
            },
          }
          const series = bars
            ? chart.addSeries(HistogramSeries, options)
            : chart.addSeries(LineSeries, { ...options, lineWidth: 2 })
          series.setData(
            line.points.map(({ at, value }) => ({ time: at as UTCTimestamp, ...(value !== null && { value }) }))
          )
          createSeriesMarkers(
            series,
            marks
              .filter((mark) => mark.line === index)
              .map(({ at, text }) => ({
                time: at as UTCTimestamp,
                text,
                position: 'aboveBar',
                shape: 'square',
                size: 0.6,
                color: color(line.color),
              }))
          )
        }
        chart.timeScale().fitContent()
        chart.subscribeCrosshairMove(({ time }) => setPointed(time as number | undefined))
        if (jumps) chart.subscribeClick(({ time }) => time !== undefined && jumpTo(time as number))
      })
      // The table still has it all.
      .catch(() => setFailed(true))
    return () => {
      gone = true
      chart?.remove()
    }
    // Drawn anew for new numbers or another theme; the rest is made anew at every render and does the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, marks, resolvedTheme])

  const valueAt = (line: Line, at?: number) => line.points.find((point) => point.at === at)?.value ?? null
  const times = [...new Set(lines.flatMap(({ points }) => points.map(({ at }) => at)))].sort((a, b) => a - b)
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
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <details className="min-w-0 grow">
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
        <a href="https://www.tradingview.com/" className="underline-offset-4 hover:underline">
          TradingView Lightweight Charts™, © 2025 TradingView, Inc.
        </a>
      </div>
    </figure>
  )
}
