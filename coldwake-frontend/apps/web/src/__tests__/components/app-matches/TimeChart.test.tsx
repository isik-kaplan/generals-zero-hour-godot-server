import { RatingChart } from '@/components/app-matches/RatingChart'
import { type Line, TimeChart } from '@/components/app-matches/TimeChart'

import { ANN, match } from '../../support/matches'
import { act, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const chart = vi.hoisted(() => {
  const series = { setData: vi.fn() }
  return {
    series,
    addSeries: vi.fn((_kind: string, _options: { priceFormat: { formatter: (value: number) => string } }) => series),
    timeScale: () => ({ fitContent: vi.fn() }),
    subscribeCrosshairMove: vi.fn((_hear: (at: { time?: number }) => void) => {}),
    subscribeClick: vi.fn((_hear: (at: { time?: number }) => void) => {}),
    remove: vi.fn(),
  }
})
const library = vi.hoisted(() => ({ createChart: vi.fn(), createSeriesMarkers: vi.fn() }))
vi.mock('lightweight-charts', () => ({
  ...library,
  CrosshairMode: { Magnet: 1 },
  HistogramSeries: 'bars',
  LineSeries: 'line',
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
const drawn = () => waitFor(() => expect(chart.series.setData).toHaveBeenCalled())

describe('TimeChart', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    library.createChart.mockReturnValue(chart)
  })

  it('draws a line with its gaps and marks, and says what is pointed at', async () => {
    render(
      <TimeChart label="Income" time="Time" lines={LINES} marks={[{ line: 0, at: 60, text: '2' }]} percent jumps />
    )
    await drawn()

    expect(chart.addSeries.mock.calls[0][0]).toBe('line')
    expect(chart.addSeries.mock.calls[0][1].priceFormat.formatter(1234)).toBe('1,234%')
    expect(chart.addSeries.mock.calls[0][1].priceFormat.formatter(2.5)).toBe('')
    expect(chart.series.setData).toHaveBeenCalledWith([{ time: 0, value: 5 }, { time: 60 }])
    expect(library.createSeriesMarkers.mock.calls[0][1]).toMatchObject([{ time: 60, text: '2', color: '--line-1' }])
    const [, options] = library.createChart.mock.calls[0]
    expect(options.timeScale.tickMarkFormatter(60)).toBe('1:00')
    expect(options.localization.timeFormatter(90)).toBe('1:30')

    const [point] = chart.subscribeCrosshairMove.mock.calls[0]
    act(() => point({ time: 0 }))
    expect(screen.getByText('5%', { selector: 'p strong' })).toBeTruthy()
    act(() => point({}))
    expect(screen.queryByText('5%', { selector: 'p strong' })).toBeNull()
  })

  it('sends the player to the moment pressed, only where the times are of a match', async () => {
    const { unmount } = render(<TimeChart label="Income" time="Time" lines={LINES} jumps />)
    await drawn()
    const [press] = chart.subscribeClick.mock.calls[0]
    press({})
    expect(jumpTo).not.toHaveBeenCalled()
    press({ time: 60 })
    expect(jumpTo).toHaveBeenCalledExactlyOnceWith(60)
    unmount()
    expect(chart.remove).toHaveBeenCalledOnce()

    vi.clearAllMocks()
    render(<TimeChart label="Days" time="Day" lines={LINES} bars />)
    await drawn()
    expect(chart.addSeries.mock.calls[0][0]).toBe('bars')
    expect(chart.subscribeClick).not.toHaveBeenCalled()
  })

  it('draws nothing once it is gone', async () => {
    render(<TimeChart label="Days" time="Day" lines={LINES} />).unmount()
    await act(async () => {})
    expect(library.createChart).not.toHaveBeenCalled()
  })

  it('keeps the numbers as a table when it cannot be drawn', async () => {
    library.createChart.mockImplementation(() => {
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
    library.createChart.mockReturnValue(chart)
    const rated = (created_at: string, rating_after: number | null) =>
      match({ created_at, players: [{ ...ANN, rating_after }] })
    const matches = [
      rated('2027-01-03T10:00:00.900Z', 1530),
      rated('2027-01-03T10:00:00.100Z', 1520),
      rated('2027-01-02T10:00:00Z', 1510),
      rated('2027-01-04T10:00:00Z', null),
    ]
    render(<RatingChart matches={matches} player="ann" t={((key: string) => key) as never} />)
    await drawn()
    expect(chart.series.setData.mock.calls[0][0].map(({ value }: { value: number }) => value)).toEqual([1510, 1530])
  })
})
