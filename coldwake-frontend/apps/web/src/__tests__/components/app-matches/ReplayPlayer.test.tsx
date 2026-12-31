import { ReplayPlayer } from '@/components/app-matches/ReplayPlayer'

import { choosePlayer } from '@/lib/playerChoices'
import { jumpTo, onTime } from '@/lib/replayJump'

import { ANN, BEN, match } from '../../support/matches'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const watch = vi.hoisted(() => vi.fn())
vi.mock('@/lib/apiClients', () => ({ createApi: () => ({ watch }) }))

const BASE = 'https://api.example.test/v0/game-files/pass/'
const PASS = {
  address: BASE,
  rules: 11,
  replay: 'https://api.example.test/replay',
  expires_at: '2027-01-02T10:10:00Z',
}
const PAGE = `${BASE}player/11/index.html`
const FILES: Record<string, Uint8Array> = {
  [PAGE]: Buffer.from('<html>'),
  [PASS.replay]: Buffer.from('CWREPLAY'),
}
const text = (buffer: ArrayBuffer) => Buffer.from(buffer).toString('latin1')
const picture = () => screen.getByTitle('The match') as HTMLIFrameElement
const said = (data: unknown, source: unknown = picture().contentWindow) =>
  act(async () => {
    window.dispatchEvent(new MessageEvent('message', { data, source: source as Window }))
  })
const state = (changed = {}) =>
  said({ type: 'state', frame: 3600, frames: 18000, rate: 60, paused: false, view: -1, ...changed })

async function start() {
  render(<ReplayPlayer match={match({ players: [ANN, { ...BEN, username: null }] })} />)
  await userEvent.click(screen.getByRole('button', { name: 'Watch the match' }))
  const sent = vi.spyOn(picture().contentWindow!, 'postMessage').mockImplementation(() => {})
  return sent as unknown as { mock: { calls: [Record<string, unknown>, string, ArrayBuffer[]][] } }
}

const forgetGameFiles = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('@/lib/gameFiles', async (real) => ({ ...(await real<object>()), forgetGameFiles }))

describe('ReplayPlayer', () => {
  beforeEach(() => {
    window.localStorage.clear()
    choosePlayer({ music: 0.6, musicOn: false, effects: 1, effectsOn: true, hidden: [] })
    watch.mockResolvedValue({ data: PASS, response: { status: 201 } })
    vi.stubGlobal(
      'fetch',
      vi.fn(async (address: string) => new Response(FILES[address] as BodyInit))
    )
  })
  afterEach(() => vi.unstubAllGlobals())

  it('runs the player where it can touch nothing of the site', async () => {
    await start()

    expect(watch).toHaveBeenCalledWith('m1')
    // allow-same-origin beside allow-scripts would undo all of it.
    expect(picture().getAttribute('sandbox')).toBe('allow-scripts')
    expect(picture().getAttribute('src')).toBe(PAGE)
    expect(screen.getByRole('status').textContent).toBe('Loading the game. This can take a minute.')
  })

  it('hands over the replay as it is once the player is there', async () => {
    const sent = await start()
    await said({ type: 'ready', protocol: 1 })

    await waitFor(() => expect(sent.mock.calls).toHaveLength(1))
    const [{ type, replay, keeps }, , brought] = sent.mock.calls[0]
    expect([type, text(replay as ArrayBuffer), keeps]).toEqual(['open', 'CWREPLAY', true])
    expect(brought).toEqual([replay])
  })

  it('offers the eyes of those whose view the player found, in the names the server knows', async () => {
    await start()
    await state()
    const eyes = () => screen.queryByRole('group', { name: 'Whose eyes to watch through' })
    expect(eyes()).toBeNull()
    await said({ type: 'views', list: [{ seat: 0, name: '<b>' }, { seat: 7, name: 'Nobody' }, null] })
    const names = within(eyes()!).getAllByRole('button')
    expect(names.map((button) => button.textContent)).toEqual(['Free camera', 'Ann'])
    await said({ type: 'views', list: 'none' })
    expect(eyes()).toBeNull()
  })

  it('steers it: pause, speed, time and eyes', async () => {
    const sent = await start()
    await state()
    const last = () => sent.mock.calls.at(-1)![0]

    await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
    expect(last()).toEqual({ type: 'pause', on: true })
    await state({ paused: true })
    await userEvent.click(screen.getByRole('button', { name: 'Play' }))
    expect(last()).toEqual({ type: 'pause', on: false })

    await userEvent.click(screen.getByRole('button', { name: '4x' }))
    expect(last()).toEqual({ type: 'speed', value: 4 })
    const speeds = within(screen.getByRole('group', { name: 'Speed' })).getAllByRole('button', { pressed: true })
    expect(speeds.map((button) => button.textContent)).toEqual(['4x'])

    // Only whoever sent a view.
    await said({ type: 'views', list: [{ seat: 1, name: 'Ben' }] })
    const eyes = within(screen.getByRole('group', { name: 'Whose eyes to watch through' }))
    expect(eyes.getAllByRole('button').map((button) => button.textContent)).toEqual(['Free camera', 'Deleted account'])
    await userEvent.click(eyes.getByRole('button', { name: 'Deleted account' }))
    expect(last()).toEqual({ type: 'view', seat: 1 })
    await state({ view: 1 })
    expect(eyes.getByRole('button', { pressed: true }).textContent).toBe('Deleted account')
  })

  it('shows how much has loaded until the match is there', async () => {
    await start()
    const bar = () =>
      screen.queryByRole('progressbar', { name: 'How much of the game has loaded' }) as HTMLProgressElement
    expect([bar().value, bar().max]).toEqual([0, 1])
    await said({ type: 'progress', done: 5, total: 20 })
    expect([bar().value, bar().max]).toEqual([5, 20])

    await state()
    expect(bar()).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await userEvent.click(screen.getByRole('button', { name: 'Watch the match' }))
    expect(bar().value).toBe(0)
  })

  it('says the speed it manages only while that is less than asked for', async () => {
    await start()
    await state({ reached: 1 })
    await userEvent.click(screen.getByRole('button', { name: '8x' }))
    await state({ reached: 5.4 })
    expect(screen.getByText('This computer manages 5.4x')).toBeTruthy()

    for (const enough of [{ reached: 7.2 }, { reached: 0 }, { reached: 5.4, paused: true }]) {
      await state(enough)
      expect(screen.queryByText(/This computer manages/)).toBeNull()
    }
  })

  it('says when the match is over, and when it left the recording', async () => {
    await start()
    await state()
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()

    await state({ ended: true, paused: true, mismatch: 1 })
    expect(screen.getByRole('status').textContent).toBe('The match is over. Move back in time to see it again.')
    expect(screen.getByRole('alert').textContent).toContain('no longer follows the recording')
    expect((screen.getByRole('button', { name: 'Play' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('slider', { name: 'Time in the match' }) as HTMLInputElement).disabled).toBe(false)
  })

  it('has the music off until it is asked for, and no volumes where the player knows none', async () => {
    const sent = await start()
    await state()
    const button = () => screen.getByRole('button', { name: 'Music' })
    expect(button().getAttribute('aria-pressed')).toBe('false')
    expect(screen.queryByRole('button', { name: 'Effects' })).toBeNull()
    expect(screen.queryByRole('slider', { name: 'Music volume' })).toBeNull()
    expect(sent.mock.calls).toEqual([])

    for (const on of [true, false]) {
      await userEvent.click(button())
      expect(sent.mock.calls.at(-1)![0]).toEqual({ type: 'music', on })
      expect(button().getAttribute('aria-pressed')).toBe(String(on))
    }
  })

  it('has the music on again in the next match of somebody who had it on', async () => {
    choosePlayer({ musicOn: true })
    const sent = await start()
    await state()
    await state()
    const music = () => sent.mock.calls.map(([message]) => message).filter(({ type }) => type === 'music')
    expect(music()).toEqual([{ type: 'music', on: true }])

    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await userEvent.click(screen.getByRole('button', { name: 'Watch the match' }))
    const again = vi.spyOn(picture().contentWindow!, 'postMessage').mockImplementation(() => {})
    await state()
    expect(again.mock.calls.map(([message]) => message)).toEqual([{ type: 'music', on: true }])
  })

  it('sends both volumes to a player that mixes them, at the start and at each change', async () => {
    choosePlayer({ musicOn: true, music: 0.3 })
    const sent = await start()
    await said({ type: 'ready', protocol: 1, sound: true })
    const sounds = () => sent.mock.calls.map(([message]) => message).filter(({ type }) => type === 'sound')
    expect(sounds()).toEqual([])
    await state()
    await state()
    expect(sounds()).toEqual([{ type: 'sound', music: 0.3, effects: 1 }])

    fireEvent.change(screen.getByRole('slider', { name: 'Effects volume' }), { target: { value: '40' } })
    expect(sounds().at(-1)).toEqual({ type: 'sound', music: 0.3, effects: 0.4 })
    await userEvent.click(screen.getByRole('button', { name: 'Effects' }))
    expect(sounds().at(-1)).toEqual({ type: 'sound', music: 0.3, effects: 0 })
    expect(sent.mock.calls.some(([{ type }]) => type === 'music')).toBe(false)
  })

  it('jumps once, where the slider is let go', async () => {
    const sent = await start()
    await state()
    const slider = screen.getByRole('slider', { name: 'Time in the match' }) as HTMLInputElement
    expect([slider.value, slider.max]).toEqual(['3600', '18000'])
    fireEvent.pointerUp(slider)
    expect(sent.mock.calls).toEqual([])

    fireEvent.change(slider, { target: { value: '6000' } })
    fireEvent.change(slider, { target: { value: '7200' } })
    await state({ frame: 3660 })
    expect(screen.getByText('2:00 / 5:00')).toBeTruthy()
    fireEvent.pointerUp(slider)
    fireEvent.pointerUp(slider)

    expect(sent.mock.calls.map(([message]) => message)).toEqual([{ type: 'jump', step: 7200 }])
    expect(slider.value).toBe('3660')
    expect(screen.getByText('1:01 / 5:00')).toBeTruthy()
  })

  it('goes on under a new pass when the old one runs out, without starting again', async () => {
    const sent = await start()
    watch.mockResolvedValue({
      data: { ...PASS, address: 'https://api.example.test/v0/game-files/new/' },
      response: { status: 201 },
    })
    await said({ type: 'pass-expired' })

    await waitFor(() => expect(sent.mock.calls).toHaveLength(1))
    expect(sent.mock.calls[0][0]).toEqual({ type: 'pass', base: 'https://api.example.test/v0/game-files/new/' })
    expect(picture().getAttribute('src')).toBe(PAGE)
  })

  it('takes nothing but numbers from the frame, and nothing at all from another window', async () => {
    await start()
    await said({ type: 'state', frame: 60, frames: 9000 }, window)
    await said(null)
    await said({ type: 'elsewhere' })
    expect(screen.queryByRole('slider')).toBeNull()

    await state({
      frame: '<b>',
      frames: Infinity,
      rate: '<b>',
      view: {},
      reached: '<b>',
      ended: '<b>',
      mismatch: '<b>',
    })
    expect((screen.getByRole('slider', { name: 'Time in the match' }) as HTMLInputElement).value).toBe('0')
    expect(screen.getByText(/^0:00 \/ /)).toBeTruthy()
    expect(document.body.textContent).not.toContain('<b>')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it.each([
    ['the player gives up', { type: 'error', message: '<b>' }],
    ['it speaks another version', { type: 'ready', protocol: 2 }],
  ])('says so and can be tried again when %s', async (_why, message) => {
    await start()
    await said(message)

    expect(screen.queryByTitle('The match')).toBeNull()
    expect(screen.getByRole('alert').textContent).toBe('The replay could not be played here.')
    await userEvent.click(screen.getByRole('button', { name: 'Watch the match' }))
    expect(picture()).toBeTruthy()
  })

  it('says so when the replay cannot be read or no pass is given', async () => {
    await start()
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 403 }))
    await said({ type: 'ready', protocol: 1 })
    expect((await screen.findByRole('alert')).textContent).toBe('The replay could not be played here.')

    watch.mockResolvedValue({ data: undefined, response: { status: 403 } })
    await userEvent.click(screen.getByRole('button', { name: 'Watch the match' }))
    // Not allowed any more, so nothing of the game stays.
    expect(forgetGameFiles).toHaveBeenCalledExactlyOnceWith()
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.queryByTitle('The match')).toBeNull()
  })

  it.each([
    [
      'the replay names no rules',
      null,
      200,
      "This replay needs a version of the game that can't be played in the browser.",
    ],
    [
      'no player has its rules',
      12,
      404,
      "This replay needs a version of the game that can't be played in the browser.",
    ],
    ['the player cannot be read', 11, 500, 'The replay could not be played here.'],
  ])('opens no frame and says why when %s', async (_why, rules, status, sentence) => {
    watch.mockResolvedValue({ data: { ...PASS, rules }, response: { status: 201 } })
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status }))
    render(<ReplayPlayer match={match()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Watch the match' }))

    expect(screen.getByRole('alert').textContent).toBe(sentence)
    expect(screen.queryByTitle('The match')).toBeNull()
  })

  it('answers every file the player asks for, and asks under the new pass once there is one', async () => {
    const name = `${'a'.repeat(24)}.bin`
    FILES[`${BASE}game/${name}`] = Buffer.from('packed')
    const sent = await start()
    const last = () => sent.mock.calls.at(-1)!

    await said({ type: 'file', id: 1, name })
    await waitFor(() => expect(last()[0]).toMatchObject({ type: 'file', id: 1 }))
    expect(text(last()[0].bytes as ArrayBuffer)).toBe('packed')
    expect(last()[2]).toEqual([last()[0].bytes])

    await said({ type: 'file', id: 2, name: 'key.bin' })
    await waitFor(() => expect(last()).toEqual([{ type: 'file', id: 2, status: 400 }, '*', []]))

    const address = 'https://api.example.test/v0/game-files/new/'
    watch.mockResolvedValue({ data: { ...PASS, address }, response: { status: 201 } })
    await said({ type: 'pass-expired' })
    await said({ type: 'file', id: 3, name })
    await waitFor(() => expect(last()[0]).toMatchObject({ id: 3 }))
    expect(fetch).toHaveBeenLastCalledWith(`${address}game/${name}`)
  })

  const marks = () =>
    within(screen.getByRole('group', { name: 'Moments in the match' }))
      .getAllByRole('button')
      .map((mark) => mark.getAttribute('aria-label'))

  it('marks what the replay itself knows, in the names the server knows, and goes to shortly before it', async () => {
    const sent = await start()
    await state()
    await said({
      type: 'marks',
      marks: [
        { step: 9000, seat: 0, kind: 'promotion', rank: 3, name: '<b>' },
        { step: 120, seat: 0, kind: 'builder', of: 1, thing: '<b>' },
        { step: 600, seat: 0, kind: 'builder', of: 1 },
        { step: 6000, seat: 0, kind: 'builder', of: 1 },
        { step: 12000, seat: 1, kind: 'defeated' },
        { step: 4500, seat: 7, kind: 'promotion', rank: 2 },
        { step: 99999, seat: 0, kind: 'promotion', rank: 5 },
        { step: 10, seat: 0, kind: 'power' },
        null,
      ],
    })

    expect(marks()).toEqual([
      'Ann reached rank 3 at 2:30',
      'Ann hunted 2 builders of Deleted account, 0:02 to 0:10',
      'Deleted account was defeated at 3:20',
    ])
    for (const name of [/^Ann reached/, /^Ann hunted/]) await userEvent.click(screen.getByRole('button', { name }))
    expect(sent.mock.calls.map(([message]) => message)).toEqual([
      { type: 'jump', step: 8700 },
      { type: 'jump', step: 1 },
    ])

    // The whole list each time.
    await said({ type: 'marks', marks: 'none' })
    expect(screen.queryByRole('group', { name: 'Moments in the match' })).toBeNull()
  })

  it('marks what the course of the match says instead, where there is one, in the colours played', async () => {
    const { container } = render(
      <ReplayPlayer
        match={match()}
        moments={[{ kind: 'superweapon', seat: 0, at: 100 }]}
        colors={new Map([[0, '#ff0000']])}
      />
    )
    await userEvent.click(screen.getByRole('button', { name: 'Watch the match' }))
    await state()
    await said({ type: 'marks', marks: [{ step: 9000, seat: 0, kind: 'promotion', rank: 3 }] })

    expect(marks()).toEqual(['Ann finished a first superweapon at 1:40'])
    expect(container.querySelector<HTMLElement>('button[aria-label^="Ann finished"]')!.style.borderColor).toBe(
      'rgb(255, 0, 0)'
    )
    await userEvent.click(screen.getByRole('button', { name: 'First superweapon' }))
    expect(screen.queryByRole('group', { name: 'Moments in the match' })).toBeNull()
  })

  it.each([
    ['map', "Replays on this map can't be watched in the browser."],
    ['rules', "This replay needs a version of the game that can't be played in the browser."],
    ['file', 'The replay could not be played here.'],
  ])('says why when the player refuses a replay for its %s', async (reason, sentence) => {
    await start()
    await said({ type: 'error', message: '<b>', reason })

    expect(screen.queryByTitle('The match')).toBeNull()
    expect(screen.getByRole('alert').textContent).toBe(sentence)
  })

  it('starts again by itself once when the browser takes the graphics away', async () => {
    await start()
    const address = 'https://api.example.test/v0/game-files/new/'
    watch.mockResolvedValue({ data: { ...PASS, address }, response: { status: 201 } })
    await said({ type: 'error', reason: 'graphics' })
    await waitFor(() => expect(picture().getAttribute('src')).toBe(`${address}player/11/index.html`))
    expect(screen.queryByRole('alert')).toBeNull()

    await said({ type: 'error', reason: 'graphics' })
    expect(screen.getByRole('alert').textContent).toBe('The replay could not be played here.')

    // Asked for by hand, it may again.
    await userEvent.click(screen.getByRole('button', { name: 'Watch the match' }))
    await said({ type: 'error', reason: 'graphics' })
    await waitFor(() => expect(picture()).toBeTruthy())
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('says where a long jump is going', async () => {
    await start()
    await state({ jump: 9000 })
    expect(screen.getByRole('status').textContent).toMatch(/^Going to 2:30\./)
    await state({ jump: 0 })
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('says when files of the game are missing, and plays on', async () => {
    await start()
    await state()
    expect(screen.queryByText(/files are missing/)).toBeNull()
    await state({ missing: 2 })

    expect(screen.getByText(/files are missing here/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy()
  })

  it('takes the game away again when it is closed', async () => {
    await start()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.queryByTitle('The match')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  describe('by keys and by what is done in the picture', () => {
    const orders = (sent: Awaited<ReturnType<typeof start>>) => sent.mock.calls.map(([message]) => message)
    const FULL = { name: 'Full screen' }
    const full = () => screen.getByRole('button', FULL).getAttribute('aria-pressed')
    beforeEach(() => {
      Element.prototype.scrollIntoView = vi.fn()
      // As on a phone that gives the whole screen to videos alone: it fills the window.
      Element.prototype.requestFullscreen = vi.fn(async () => Promise.reject(new Error('videos only')))
      HTMLElement.prototype.showPopover = vi.fn()
    })

    it('pauses and skips ten seconds, within the match', async () => {
      const sent = await start()
      expect(fireEvent.keyDown(document.body, { code: 'ArrowRight' })).toBe(false)
      expect(fireEvent.keyDown(document.body, { code: 'Space' })).toBe(false)
      expect(orders(sent)).toEqual([])

      await state()
      for (const code of ['Space', 'ArrowLeft', 'ArrowRight']) fireEvent.keyDown(document.body, { code })
      await state({ frame: 60 })
      fireEvent.keyDown(document.body, { code: 'ArrowLeft' })
      await state({ frame: 60, jump: 17990 })
      fireEvent.keyDown(document.body, { code: 'ArrowRight' })
      expect(orders(sent)).toEqual([
        { type: 'pause', on: true },
        { type: 'jump', step: 3000 },
        { type: 'jump', step: 4200 },
        { type: 'jump', step: 1 },
        { type: 'jump', step: 18000 },
      ])

      await state({ ended: true })
      fireEvent.keyDown(document.body, { code: 'Space' })
      expect(orders(sent)).toHaveLength(5)
    })

    it('leaves every other key, and those of a field or a button, alone', async () => {
      const sent = await start()
      await state()
      expect(fireEvent.keyDown(document.body, { code: 'KeyQ' })).toBe(true)
      expect(fireEvent.keyDown(document.body, { code: 'Space', ctrlKey: true })).toBe(true)
      expect(fireEvent.keyDown(screen.getByRole('slider', { name: 'Time in the match' }), { code: 'ArrowLeft' })).toBe(
        true
      )
      expect(fireEvent.keyDown(screen.getByRole('button', { name: '4x' }), { code: 'Space' })).toBe(true)
      expect(orders(sent)).toEqual([])
    })

    it('fills the window at F or a double press, and gives it back at Escape or when closed', async () => {
      await start()
      await state()
      await act(async () => void fireEvent.keyDown(document.body, { code: 'KeyF' }))
      expect(full()).toBe('true')
      fireEvent.keyDown(document.body, { code: 'Escape' })
      expect(full()).toBe('false')
      fireEvent.keyDown(document.body, { code: 'Escape' })
      expect(full()).toBe('false')

      await said({ type: 'input', what: 'double' })
      expect(full()).toBe('true')
      await userEvent.click(screen.getByRole('button', { name: 'Close' }))
      await userEvent.click(screen.getByRole('button', { name: 'Watch the match' }))
      expect(full()).toBe('false')
    })

    it('hears the keys pressed in the picture, and nothing it does not know', async () => {
      const sent = await start()
      await state()
      await said({ type: 'input', what: 'key', code: 'Space' })
      await said({ type: 'input', what: 'move' })
      await said({ type: 'input', what: 'else' })
      expect(orders(sent)).toEqual([{ type: 'pause', on: true }])
    })

    it('goes where a chart was pressed, as soon as there is a match to move in', async () => {
      const sent = await start()
      act(() => jumpTo(90))
      await state({ frames: 0 })
      expect(orders(sent)).toEqual([])
      await state()
      await state()
      expect(orders(sent)).toEqual([{ type: 'jump', step: 5400 }])
      act(() => jumpTo(10))
      expect(orders(sent)).toEqual([
        { type: 'jump', step: 5400 },
        { type: 'jump', step: 600 },
      ])
      expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
    })

    it('opens for a moment pressed in a chart, and says where it is until it closes', async () => {
      const heard = vi.fn()
      const stop = onTime(heard)
      render(<ReplayPlayer match={match()} />)
      await act(async () => jumpTo(90))
      expect(picture()).toBeTruthy()
      await state()
      expect(heard).toHaveBeenLastCalledWith(60)
      await userEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(heard).toHaveBeenLastCalledWith(undefined)
      stop()
    })
  })

  it('lies over the picture it was given', () => {
    render(<ReplayPlayer match={match()} poster={<p>A battle</p>} />)
    expect(screen.getByText('A battle')).toBeTruthy()
  })

  it('says so when the server is asked for too much, in the match or before it', async () => {
    const sentence = 'Too many requests. Try again in a minute.'
    const busy = () => new Response(null, { status: 429, headers: { 'Retry-After': '9999' } })
    const sent = await start()
    await state()
    vi.mocked(fetch).mockImplementation(async () => busy())
    await said({ type: 'file', id: 1, name: `${'c'.repeat(24)}.bin` })
    expect(await screen.findByText(sentence)).toBeTruthy()
    // The match stays: what it lacks comes later.
    expect(picture()).toBeTruthy()
    expect(sent.mock.calls.at(-1)![0]).toEqual({ type: 'file', id: 1, status: 429 })

    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await userEvent.click(screen.getByRole('button', { name: 'Watch the match' }))
    expect(screen.getByRole('alert').textContent).toBe(sentence)
  })

  it('takes the shape of the picture from the player, within reason', async () => {
    await start()
    const shape = () => picture().parentElement!.style.getPropertyValue('--shape')
    await said({ type: 'ready', protocol: 1, width: 1600, height: 1000 })
    expect(shape()).toBe('1.6')
    await said({ type: 'ready', protocol: 1, width: 9000, height: 1 })
    expect(Number(shape())).toBeCloseTo(16 / 9)
  })
})
