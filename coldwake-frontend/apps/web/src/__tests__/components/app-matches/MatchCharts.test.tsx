import { MatchCharts } from '@/components/app-matches/MatchCharts'

import { tellTime } from '@/lib/replayJump'

import { courseSeat, rowsIn } from '../../support/matches'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Range = { from: number; to: number }
type Options = {
  color: string
  visible?: boolean
  priceFormat: { formatter: (value: number) => string }
  autoscaleInfoProvider: (own: () => { priceRange: { minValue: number; maxValue: number } } | null) => object
}
const library = vi.hoisted(() => ({ createChart: vi.fn() }))
vi.mock('lightweight-charts', () => ({ ...library, CrosshairMode: { Magnet: 1 }, LineSeries: 'line' }))
vi.mock('@/lib/chartColor', () => ({ chartColor: (_: HTMLElement, token: string) => token, hexColor: () => '#ffffff' }))
const jumpTo = vi.hoisted(() => vi.fn())
vi.mock('@/lib/replayJump', async (real) => ({ ...(await real<object>()), jumpTo }))

/** A chart as the library makes one, ten pixels a value. */
function aChart() {
  const heard: { move?: (at: { time?: number }) => void; press?: (at: { time?: number }) => void } = {}
  const drawn: { options: Options; pane: number; data: { time: number; value?: number }[] }[] = []
  let range: Range | null = null
  let ranged = (_: Range | null) => {}
  const panes = Array.from({ length: 8 }, () => ({ setStretchFactor: vi.fn() }))
  const chart = {
    heard,
    drawn,
    range: () => range,
    forget: () => (range = null),
    drag: (to: Range) => {
      range = to
      ranged(to)
    },
    remove: vi.fn(),
    panes: () => panes,
    addSeries: (_: string, options: Options, pane: number) => {
      const series = { options, pane, data: [] as { time: number }[] }
      drawn.push(series)
      return {
        setData: (data: { time: number }[]) => (series.data = data),
        applyOptions: (more: object) => Object.assign(series.options, more),
      }
    },
    timeScale: () => ({
      width: () => 500,
      getVisibleLogicalRange: () => range,
      setVisibleLogicalRange: (to: Range) => chart.drag(to),
      subscribeVisibleLogicalRangeChange: (hear: typeof ranged) => (ranged = hear),
      logicalToCoordinate: (value: number) => (Number.isInteger(value) ? (value - (range?.from ?? 0)) * 10 : 0),
      coordinateToLogical: (x: number) => (x < 0 ? null : x / 10 + (range?.from ?? 0)),
    }),
    subscribeCrosshairMove: (hear: typeof heard.move) => (heard.move = hear),
    subscribeClick: (hear: typeof heard.press) => (heard.press = hear),
  }
  return chart
}

// Seven minutes.
const long = (value: number) => Array.from({ length: 42 }, () => value)
const steady = {
  army: long(5000),
  money: long(100),
  earned: long(50),
  units: long(4),
  buildings: long(2),
  destroyed: long(0),
  lost: long(0),
  experience: long(0),
}
const COURSE = {
  every: 10,
  seats: [
    courseSeat(0, {
      ...steady,
      color: '#dde20d',
      promotions: [{ turn: 30 * 60, rank: 2 }],
      superweapons: [{ turn: 30 * 200, name: 'ChinaNuclearMissileLauncher' }],
    }),
    courseSeat(1, { ...steady, army: long(0), defeated: 30 * 100 }),
  ],
}

let chart: ReturnType<typeof aChart>
async function show(jumps = true) {
  const shown = render(<MatchCharts course={COURSE} names={['Ann', 'Ben']} jumps={jumps} />)
  await waitFor(() => expect(chart.range()).not.toBeNull())
  return shown
}
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const title = (name: RegExp) => screen.getByText(name, { selector: 'p > span' }).parentElement!.textContent
const playhead = (container: HTMLElement) => container.querySelector<HTMLElement>('.bg-primary')!
/** The element the chart is drawn in. */
const canvas = (container: HTMLElement) => container.querySelector('div.absolute.inset-0')!

describe('MatchCharts', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    chart = aChart()
    library.createChart.mockImplementation(() => chart)
  })

  it('draws a chart for each measure over the same time, a line a player, none after a defeat', async () => {
    await show()

    expect(chart.drawn.map(({ pane }) => pane)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7])
    const [ann, ben] = chart.drawn
    expect(ann.data[0]).toEqual({ time: 10, value: 5000 })
    // Three more, empty ones: there is room for what is written at the end.
    expect([ann.data.length, ann.data.at(-1)]).toEqual([45, { time: 450 }])
    expect(ben.data.filter(({ value }) => value !== undefined)).toHaveLength(11)
    // Her yellow would not be seen on white.
    expect(ann.options.color).not.toBe('#dde20d')
    expect(ben.options.color).toBe('#ff0000')
    expect(ann.options.priceFormat.formatter(5000)).toBe('5,000')
    expect(ann.options.priceFormat.formatter(0.5)).toBe('')
    const scale = ann.options.autoscaleInfoProvider
    expect(scale(() => ({ priceRange: { minValue: 3, maxValue: 9 } }))).toEqual({
      priceRange: { minValue: 0, maxValue: 9 },
    })
    expect(scale(() => null)).toEqual({ priceRange: { minValue: 0, maxValue: 1 } })
    const [, options] = library.createChart.mock.calls[0]
    expect(options.timeScale.tickMarkFormatter(60)).toBe('1:00')
    expect(options.localization.timeFormatter(90)).toBe('1:30')
  })

  it('marks what happened above the charts, a row a player, and goes there', async () => {
    const { container } = await show()
    const marks = within(screen.getByRole('group', { name: 'Moments in the match' })).getAllByRole('button')
    expect(marks.map((mark) => mark.getAttribute('aria-label'))).toEqual([
      'Ann reached rank 2 at 1:00',
      'Ann finished a first superweapon at 3:20',
      'Ben was defeated at 1:40',
    ])
    fireEvent.click(marks[1])
    expect(jumpTo).toHaveBeenLastCalledWith(195)

    // Ten pixels a value of ten seconds, the first of which stands at 0.
    const lane = container.querySelector<HTMLElement>('div[style*="--gutter"]')!
    const scale = () => ['--zero', '--second'].map((name) => lane.style.getPropertyValue(name))
    expect(scale()).toEqual(['-10px', '1px'])
    act(() => chart.drag({ from: 5.5, to: 20 }))
    expect(scale()).toEqual(['-65px', '1px'])

    press('Ann')
    expect(screen.queryByRole('button', { name: /^Ann reached/ })).toBeNull()
    expect(screen.getByRole('button', { name: /^Ben was/ })).toBeTruthy()
  })

  it('leaves a mark nothing to press where no replay plays', async () => {
    await show(false)
    fireEvent.click(screen.getByRole('button', { name: /^Ben was/ }))
    expect(jumpTo).not.toHaveBeenCalled()
  })

  it('says what everybody had at the time pointed at, or at the end', async () => {
    await show()
    expect(title(/^Army value/)).toBe('Army value5,000–')
    expect(screen.getByText('7:00', { selector: 'strong' })).toBeTruthy()
    act(() => chart.heard.move!({ time: 50 }))
    expect(title(/^Army value/)).toBe('Army value5,0000')
    expect(title(/^Income a minute \(3/)).toMatch(/300300$/)
    expect(screen.getByText('0:50', { selector: 'strong' })).toBeTruthy()
    // The room after the end is no time of the match.
    act(() => chart.heard.move!({ time: 450 }))
    expect(screen.getByText('7:00', { selector: 'strong' })).toBeTruthy()
    act(() => chart.heard.move!({}))
    expect(screen.getByText('7:00', { selector: 'strong' })).toBeTruthy()
  })

  it('sends the player to the moment pressed, where there is one to watch', async () => {
    const { unmount } = await show()
    chart.heard.press!({})
    expect(jumpTo).not.toHaveBeenCalled()
    chart.heard.press!({ time: 60 })
    expect(jumpTo).toHaveBeenCalledExactlyOnceWith(60)
    expect(screen.getByText(/Press a moment to watch it/)).toBeTruthy()
    unmount()
    expect(chart.remove).toHaveBeenCalledOnce()

    chart = aChart()
    await show(false)
    expect(chart.heard.press).toBeUndefined()
    expect(screen.queryByText(/Press a moment to watch it/)).toBeNull()
  })

  it('stands a line where the player is, between two values too', async () => {
    const { container } = await show()
    expect(playhead(container).hidden).toBe(true)
    act(() => tellTime(35))
    expect(playhead(container).hidden).toBe(false)
    expect(playhead(container).style.transform).toBe('translateX(25px)')
    act(() => tellTime(3))
    expect(playhead(container).style.transform).toBe('translateX(0px)')
    // It moves with what is shown, and out of sight.
    act(() => tellTime(35))
    act(() => chart.drag({ from: 1, to: 20 }))
    expect(playhead(container).style.transform).toBe('translateX(15px)')
    act(() => chart.drag({ from: 10, to: 20 }))
    expect(playhead(container).hidden).toBe(true)
    act(() => chart.drag({ from: 0, to: 20 }))
    act(() => tellTime())
    expect(playhead(container).hidden).toBe(true)
  })

  it('shows a part of the match, never more than there is', async () => {
    await show()
    const whole = { from: 0, to: 44 }
    expect(chart.range()).toEqual(whole)
    expect(screen.queryByRole('button', { name: '10 minutes' })).toBeNull()
    press('5 minutes')
    expect(chart.range()).toEqual({ from: 0, to: 30 })
    press('Closer')
    expect(chart.range()).toEqual({ from: 7.5, to: 22.5 })
    press('2 minutes')
    expect(chart.range()).toEqual({ from: 7.5, to: 19.5 })
    press('Farther')
    press('Farther')
    press('Farther')
    expect(chart.range()).toEqual(whole)
    act(() => chart.drag({ from: 40, to: 60 }))
    expect(chart.range()).toEqual({ from: 24, to: 44 })
    press('All')
    expect(chart.range()).toEqual(whole)
  })

  it('zooms by the wheel only with a key, and moves sideways, so the page still scrolls', async () => {
    const { container } = await show()
    const wheel = (how: WheelEventInit) => fireEvent.wheel(canvas(container), { cancelable: true, ...how })
    expect(wheel({ deltaY: 40 })).toBe(true)
    expect(chart.range()).toEqual({ from: 0, to: 44 })

    // Closer around what the pointer is on.
    expect(wheel({ deltaY: -500, ctrlKey: true, clientX: 200 })).toBe(false)
    expect(chart.range()!.from).toBeCloseTo(20 - 20 * Math.exp(-0.5))
    expect(chart.range()!.to).toBeCloseTo(20 + 24 * Math.exp(-0.5))
    act(() => chart.drag({ from: 10, to: 20 }))
    wheel({ deltaY: 10, metaKey: true, clientX: -5 })
    expect(chart.range()!.from).toBe(10)
    act(() => chart.drag({ from: 10, to: 20 }))
    expect(wheel({ deltaX: 50 })).toBe(false)
    expect(chart.range()).toEqual({ from: 11, to: 21 })
  })

  it('takes players away and brings them back', async () => {
    await show()
    const ben = screen.getByRole('button', { name: 'Ben' })
    fireEvent.click(ben)
    expect(chart.drawn.map(({ options }) => options.visible)).toEqual(Array(8).fill([undefined, false]).flat())
    expect(ben.getAttribute('aria-pressed')).toBe('false')
    expect(title(/^Army value/)).toBe('Army value5,000')
    fireEvent.click(ben)
    expect(chart.drawn[1].options.visible).toBe(true)
    expect(ben.getAttribute('aria-pressed')).toBe('true')
  })

  it('keeps the numbers as tables, a row a minute, when it cannot be drawn', async () => {
    library.createChart.mockImplementation(() => {
      throw new Error('no canvas')
    })
    const { container } = render(<MatchCharts course={COURSE} names={['Ann', 'Ben']} jumps />)
    await waitFor(() => expect(canvas(container)).toBeNull())
    const army = rowsIn(screen.getByRole('region', { name: 'Army value', hidden: true }))
    expect(army).toHaveLength(8)
    expect([army[0], army[1], army.at(-1)]).toEqual([
      ['Time', 'Ann', 'Ben'],
      ['1:00', '5,000', '0'],
      ['7:00', '5,000', '–'],
    ])
    // Nothing to steer is no error.
    for (const name of ['All', 'Closer', '2 minutes']) press(name)
    expect(within(container).getByRole<HTMLButtonElement>('button', { name: 'Ann' }).disabled).toBe(true)
  })

  it('draws nothing once it is gone, and hears no wheel before it is there', async () => {
    const { container, unmount } = render(<MatchCharts course={COURSE} names={['Ann', 'Ben']} jumps />)
    expect(fireEvent.wheel(canvas(container), { deltaY: -50, ctrlKey: true, cancelable: true })).toBe(true)
    act(() => tellTime(35))
    expect(playhead(container).hidden).toBe(true)
    unmount()
    await act(async () => {})
    expect(library.createChart).not.toHaveBeenCalled()
  })
})
