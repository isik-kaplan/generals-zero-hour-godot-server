import { MatchCharts } from '@/components/app-matches/MatchCharts'

import { tellTime } from '@/lib/replayJump'

import { courseSeat, rowsIn } from '../../support/matches'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const library = vi.hoisted(() => ({ make: vi.fn() }))
vi.mock('uplot', () => ({
  default: class {
    constructor(...from: unknown[]) {
      return library.make(...from) as object
    }
  },
}))
vi.mock('@/lib/chartColor', () => ({ chartColor: (_: HTMLElement, token: string) => token, hexColor: () => '#ffffff' }))
const jumpTo = vi.hoisted(() => vi.fn())
vi.mock('@/lib/replayJump', async (real) => ({ ...(await real<object>()), jumpTo }))

type Options = {
  height: number
  scales: { y: { range: (_: unknown, min: number, max: number | null) => number[] } }
  axes: { show?: boolean; values: (_: unknown, splits: number[]) => string[] }[]
  series: { stroke?: string }[]
}
/** The charts drawn, each as the library was asked for it. */
let charts: ReturnType<typeof aChart>[] = []
function aChart(options: Options, data: (number | null)[][]) {
  return { options, data, setScale: vi.fn(), setSeries: vi.fn(), setSize: vi.fn(), destroy: vi.fn() }
}
const resize = vi.hoisted(() => ({ now: () => {} }))
/** What is shown, by the numbers of the values: the library is told seconds. */
const range = () => {
  const [name, { min, max }] = charts[0].setScale.mock.lastCall!
  expect(name).toBe('x')
  return { from: min / 10 - 1, to: max / 10 - 1 }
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

async function show(jumps = true) {
  const shown = render(<MatchCharts course={COURSE} names={['Ann', 'Ben']} jumps={jumps} />)
  await waitFor(() => expect(charts).toHaveLength(8))
  return shown
}
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const title = (name: RegExp) => screen.getByText(name, { selector: 'p > span' }).parentElement!.textContent
const playhead = (container: HTMLElement) => container.querySelector<HTMLElement>('.bg-primary')!
/** The element the chart is drawn in. */
const canvas = (container: HTMLElement) => container.querySelector('div.absolute.inset-0')!

/** 440 pixels for 44 values: ten a value of ten seconds, the first of which stands at 0. */
const WIDE = 440
/** The simulated browser's own pointer events know no place. */
const pointer = (container: HTMLElement, type: string, x: number, buttons = 1) =>
  fireEvent(canvas(container), new MouseEvent(type, { bubbles: true, clientX: x, buttons }))
const drag = (container: HTMLElement, by: number) => {
  pointer(container, 'pointerdown', 200)
  pointer(container, 'pointermove', 200 + by)
}

describe('MatchCharts', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    charts = []
    library.make.mockImplementation((options: Options, data: number[][]) => {
      charts.push(aChart(options, data))
      return charts.at(-1)
    })
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(WIDE + 64)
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
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('draws a chart for each measure over the same time, a line a player, none after a defeat', async () => {
    await show()

    const [army] = charts
    expect(army.data[0].slice(0, 2)).toEqual([10, 20])
    expect(army.data[1]).toEqual(Array(42).fill(5000))
    expect(army.data[2].filter((value) => value !== null)).toHaveLength(11)
    // Her yellow would not be seen on white.
    expect(army.options.series[1].stroke).not.toBe('#dde20d')
    expect(army.options.series[2].stroke).toBe('#ff0000')
    // Every chart starts at nothing, with room above for what is written there.
    expect(army.options.scales.y.range(null, 3, 7)).toEqual([0, 10])
    expect(army.options.scales.y.range(null, 0, null)[1]).toBeGreaterThan(1)
    const [time, amount] = army.options.axes
    expect(time.values(null, [60, 90])).toEqual(['1:00', '1:30'])
    expect(amount.values(null, [5000, 0.5])).toEqual(['5,000', ''])
    // Only the lowest names the time.
    expect(charts.map(({ options }) => options.axes[0].show)).toEqual([...Array(7).fill(false), true])
    act(() => resize.now())
    expect(charts[0].setSize).toHaveBeenCalledExactlyOnceWith({ width: WIDE + 64, height: 148 })
    expect(charts[7].setSize).toHaveBeenCalledExactlyOnceWith({ width: WIDE + 64, height: 176 })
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

    const lane = container.querySelector<HTMLElement>('div[style*="--zero"]')!
    const scale = () => ['--zero', '--second'].map((name) => lane.style.getPropertyValue(name))
    expect(scale()).toEqual(['-10px', '1px'])
    press('5 minutes')
    drag(container, -WIDE)
    // The last thirty of the 44.
    const [zero, second] = scale().map(parseFloat)
    expect(zero).toBeCloseTo(-15 * (WIDE / 30))
    expect(second).toBeCloseTo(WIDE / 300)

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
    const { container } = await show()
    const point = (x: number) => pointer(container, 'pointermove', x, 0)
    expect(title(/^Army value/)).toBe('Army value5,000–')
    expect(screen.getByText('7:00', { selector: 'strong' })).toBeTruthy()
    point(40)
    expect(title(/^Army value/)).toBe('Army value5,0000')
    expect(title(/^Income a minute \(3/)).toMatch(/300300$/)
    expect(screen.getByText('0:50', { selector: 'strong' })).toBeTruthy()
    // The room after the end is no time of the match.
    point(435)
    expect(screen.getByText('7:00', { selector: 'strong' })).toBeTruthy()
    point(40)
    fireEvent.pointerLeave(canvas(container))
    expect(screen.getByText('7:00', { selector: 'strong' })).toBeTruthy()
  })

  it('sends the player to the moment pressed, where there is one to watch', async () => {
    const { container, unmount } = await show()
    const click = (on: HTMLElement, x: number) => fireEvent.click(canvas(on), { clientX: x })
    click(container, WIDE + 20)
    expect(jumpTo).not.toHaveBeenCalled()
    pointer(container, 'pointerdown', 50)
    pointer(container, 'pointermove', 52)
    click(container, 52)
    expect(jumpTo).toHaveBeenCalledExactlyOnceWith(60)
    // Letting go after dragging is no press.
    drag(container, -100)
    click(container, 100)
    expect(jumpTo).toHaveBeenCalledOnce()
    expect(screen.getByText(/Press a moment to watch it/)).toBeTruthy()
    unmount()
    for (const { destroy } of charts) expect(destroy).toHaveBeenCalledOnce()

    charts = []
    const without = await show(false)
    click(without.container, 50)
    expect(jumpTo).toHaveBeenCalledOnce()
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
    press('5 minutes')
    expect(playhead(container).style.transform).toBe(`translateX(${2.5 * (WIDE / 30)}px)`)
    drag(container, -WIDE)
    expect(playhead(container).hidden).toBe(true)
    press('All')
    expect(playhead(container).hidden).toBe(false)
    act(() => tellTime())
    expect(playhead(container).hidden).toBe(true)
  })

  it('shows a part of the match, never more than there is', async () => {
    const { container } = await show()
    const whole = { from: 0, to: 44 }
    expect(range()).toEqual(whole)
    expect(screen.queryByRole('button', { name: '10 minutes' })).toBeNull()
    press('5 minutes')
    expect(range()).toEqual({ from: 0, to: 30 })
    press('Closer')
    expect(range()).toEqual({ from: 7.5, to: 22.5 })
    press('2 minutes')
    expect(range()).toEqual({ from: 7.5, to: 19.5 })
    press('Farther')
    press('Farther')
    press('Farther')
    expect(range()).toEqual(whole)
    press('5 minutes')
    drag(container, -WIDE)
    expect(range()).toEqual({ from: 14, to: 44 })
    press('All')
    expect(range()).toEqual(whole)
  })

  it('zooms by the wheel only with a key, and moves sideways, so the page still scrolls', async () => {
    const { container } = await show()
    const wheel = (how: WheelEventInit) => fireEvent.wheel(canvas(container), { cancelable: true, ...how })
    expect(wheel({ deltaY: 40 })).toBe(true)
    expect(range()).toEqual({ from: 0, to: 44 })

    // Closer around what the pointer is on.
    expect(wheel({ deltaY: -500, ctrlKey: true, clientX: 200 })).toBe(false)
    expect(range().from).toBeCloseTo(20 - 20 * Math.exp(-0.5))
    expect(range().to).toBeCloseTo(20 + 24 * Math.exp(-0.5))
    const { from } = range()
    wheel({ deltaY: 10, metaKey: true, clientX: -5 })
    expect(range().from).toBeCloseTo(from)
    const before = range()
    expect(wheel({ deltaX: 44 })).toBe(false)
    expect(range().from).toBeCloseTo(before.from + (before.to - before.from) / 10)
  })

  it('takes players away and brings them back', async () => {
    await show()
    const ben = screen.getByRole('button', { name: 'Ben' })
    fireEvent.click(ben)
    for (const { setSeries } of charts) expect(setSeries).toHaveBeenLastCalledWith(2, { show: false })
    expect(ben.getAttribute('aria-pressed')).toBe('false')
    expect(title(/^Army value/)).toBe('Army value5,000')
    fireEvent.click(ben)
    expect(charts[0].setSeries).toHaveBeenLastCalledWith(2, { show: true })
    expect(ben.getAttribute('aria-pressed')).toBe('true')
  })

  it('keeps the numbers as tables, a row a minute, when it cannot be drawn', async () => {
    library.make.mockImplementation(() => {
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
    pointer(container, 'pointermove', 50)
    fireEvent.click(canvas(container), { clientX: 50 })
    act(() => tellTime(35))
    expect(playhead(container).hidden).toBe(true)
    unmount()
    await act(async () => {})
    expect(library.make).not.toHaveBeenCalled()
  })
})
