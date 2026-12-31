import type uPlot from 'uplot'

/** How wide the numbers at a chart's right stand. */
export const GUTTER = 64

type Color = (token: string) => string

/** What our charts have in common: quiet lines, the numbers at the right, no legend, and a line at the pointer. */
export function plotOptions(element: HTMLElement, color: Color, amount: (value: number) => string) {
  const text = { stroke: color('--muted-foreground'), font: `12px ${getComputedStyle(element).fontFamily}` }
  const axes: [uPlot.Axis, uPlot.Axis] = [
    { ...text, size: 28, grid: { show: false }, ticks: { show: false } },
    {
      ...text,
      side: 1,
      size: GUTTER,
      space: 28,
      grid: { stroke: color('--border'), width: 1 },
      ticks: { show: false },
      // Nothing drawn here has halves, so its scale names none.
      values: (_, splits) => splits.map((value) => (Number.isInteger(value) ? amount(value) : '')),
    },
  ]
  return {
    axes,
    padding: [0, 0, 0, 0] as uPlot.Padding,
    legend: { show: false },
    cursor: { y: false, drag: { x: false, y: false } } as uPlot.Cursor,
  }
}
