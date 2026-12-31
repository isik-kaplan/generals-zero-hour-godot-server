import { RatingChart } from '@/components/app-matches/RatingChart'
import { type Line, TimeChart } from '@/components/app-matches/TimeChart'

import { ANN, match } from '../../support/matches'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Plot = {
  ctx: Record<string, unknown>
  cursor: { idx: number | null; left: number }
  valToPos: () => number
  width: number
}
type Options = {
  scales: Record<'x' | 'y', { range?: (_: unknown, min: number, max: number) => number[] }>
  axes: { splits?: (plot: Plot) => number[]; values: (_: unknown, splits: number[]) => string[] }[]
  series: { stroke?: string; fill?: string }[]
  hooks: Record<'setCursor' | 'draw', ((plot: Plot) => void)[]>
}
const library = vi.hoisted(() => ({ make: vi.fn(), destroy: vi.fn(), setSize: vi.fn(), bars: vi.fn() }))
vi.mock('uplot', () => ({
  default: class {
    static paths = { bars: library.bars }
    destroy = library.destroy
    setSize = library.setSize
    constructor(...from: unknown[]) {
      library.make(...from)
    }
  },
}))
vi.mock('@/lib/chartColor', () => ({ chartColor: (_: HTMLElement, token: string) => token }))
const jumpTo = vi.hoisted(() => vi.fn())
vi.mock('@/lib/replayJump', () => ({ jumpTo }))

const LINES: Line[] = [
  {
    name: 'Ann',
    color: '--line-1',
    points: [
      { at: 0, value: 5 },
      { at: 60, value: null },
    ],
  },
]
/** What the library was asked to draw. */
async function drawn() {
  await waitFor(() => expect(library.make).toHaveBeenCalled())
  return library.make.mock.lastCall as [Options, (number | null)[][], HTMLElement]
}
const plot = (idx: number | null, left = 5): Plot => ({
  ctx: { save: vi.fn(), restore: vi.fn(), fillText: vi.fn() },
  cursor: { idx, left },
  valToPos: () => 100,
  width: 180,
})
const resize = vi.hoisted(() => ({ now: () => {} }))

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(hear: () => void) {
        resize.now = hear
      }
      observe() {}
      disconnect() {}
    }
  )
})
afterEach(() => vi.unstubAllGlobals())

describe('TimeChart', () => {
  it('draws a line with its gaps and marks, and says what is pointed at', async () => {
    const marks = [
      { line: 0, at: 0, text: '2' },
      { line: 0, at: 60, text: '3' },
    ]
    render(<TimeChart label="Income" time="Time" lines={LINES} marks={marks} percent jumps />)
    const [options, data] = await drawn()

    expect(data).toEqual([
      [0, 60],
      [5, null],
    ])
    const [time, amount] = options.axes
    expect(amount.values(null, [1234, 2.5])).toEqual(['1,234%', ''])
    expect(time.values(null, [60, 90])).toEqual(['1:00', '1:30'])
    expect(time.splits!(plot(null))).toEqual([0, 60])
    expect(time.splits!({ ...plot(null), width: 90 })).toEqual([0])
    expect(options.scales.x.range!(null, 0, 60)).toEqual([0, 60])
    // Nothing is known of the second moment, so nothing stands there.
    const canvas = plot(null)
    options.hooks.draw[0](canvas)
    expect(canvas.ctx.fillText).toHaveBeenCalledExactlyOnceWith('2', 100, 100 - 8 * devicePixelRatio)
    act(() => resize.now())
    expect(library.setSize).toHaveBeenCalledOnce()

    const [point] = options.hooks.setCursor
    act(() => point(plot(0)))
    expect(screen.getByText('5%', { selector: 'p strong' })).toBeTruthy()
    act(() => point(plot(0, -10)))
    expect(screen.queryByText('5%', { selector: 'p strong' })).toBeNull()
  })

  it('sends the player to the moment pressed, only where the times are of a match', async () => {
    const { unmount } = render(<TimeChart label="Income" time="Time" lines={LINES} jumps />)
    const [options, , element] = await drawn()
    fireEvent.click(element)
    expect(jumpTo).not.toHaveBeenCalled()
    act(() => options.hooks.setCursor[0](plot(1)))
    fireEvent.click(element)
    expect(jumpTo).toHaveBeenCalledExactlyOnceWith(60)
    unmount()
    expect(library.destroy).toHaveBeenCalledOnce()
  })

  it('draws bars from nothing on, each half beside its time', async () => {
    render(<TimeChart label="Days" time="Day" lines={LINES} bars />)
    const [options, , element] = await drawn()
    expect(library.bars).toHaveBeenCalledOnce()
    expect(options.series[1].fill).toBe('--line-1')
    expect(options.scales.x.range!(null, 0, 60)).toEqual([-30, 90])
    expect(options.scales.y.range!(null, 3, 7)).toEqual([0, 7])
    act(() => options.hooks.setCursor[0](plot(1)))
    fireEvent.click(element)
    expect(jumpTo).not.toHaveBeenCalled()
  })

  it('gives a single time room of its own', async () => {
    render(<TimeChart label="Days" time="Day" lines={[{ ...LINES[0], points: [{ at: 50, value: 1 }] }]} />)
    const [options] = await drawn()
    expect(options.scales.x.range!(null, 50, 50)).toEqual([49, 51])
  })

  it('draws nothing once it is gone', async () => {
    render(<TimeChart label="Days" time="Day" lines={LINES} />).unmount()
    await act(async () => {})
    expect(library.make).not.toHaveBeenCalled()
  })

  it('keeps the numbers as a table when it cannot be drawn', async () => {
    library.make.mockImplementationOnce(() => {
      throw new Error('no canvas')
    })
    const { container } = render(<TimeChart label="Days" time="Day" lines={LINES} />)
    await waitFor(() => expect(container.querySelector('.h-64')).toBeNull())
    expect([...container.querySelectorAll('tbody tr')].map((row) => row.textContent)).toEqual(['Jan 15', 'Jan 1–'])
  })
})

describe('RatingChart', () => {
  it('draws the rating after each match, oldest first, the later of two at once', async () => {
    vi.clearAllMocks()
    const rated = (created_at: string, rating_after: number | null) =>
      match({ created_at, players: [{ ...ANN, rating_after }] })
    const matches = [
      rated('2027-01-03T10:00:00.900Z', 1530),
      rated('2027-01-03T10:00:00.100Z', 1520),
      rated('2027-01-02T10:00:00Z', 1510),
      rated('2027-01-04T10:00:00Z', null),
    ]
    render(<RatingChart matches={matches} player="ann" t={((key: string) => key) as never} />)
    const [, data] = await drawn()
    expect(data[1]).toEqual([1510, 1530])
  })
})
