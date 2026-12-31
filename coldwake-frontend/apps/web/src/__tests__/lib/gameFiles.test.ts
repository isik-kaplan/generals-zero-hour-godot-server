import { forgetGameFiles, gameFiles } from '@/lib/gameFiles'
import { chooseToKeep } from '@/lib/storageChoices'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const MIB = 2 ** 20
const name = (number: number) => `${number.toString(16).padStart(24, '0')}.bin`
const FOLDER = 'https://api.example.test/pass/game/'

/** The browser's caches, as far as they are used here. */
function fakeCaches() {
  const stores = new Map<string, Map<string, Response>>()
  return {
    stores,
    keys: async () => [...stores.keys()],
    delete: async (store: string) => stores.delete(store),
    open: async (store: string) => {
      const files = stores.get(store) ?? new Map<string, Response>()
      stores.set(store, files)
      return {
        keys: async () => [...files.keys()],
        match: async (key: string) => files.get(key)?.clone(),
        put: vi.fn(async (key: string, file: Response) => void files.set(key, file)),
      }
    },
  }
}

const sized = (bytes: number) => new Response('kept', { headers: { 'X-Size': String(bytes) } })
const read = (file: object) => ('bytes' in file ? Buffer.from(file.bytes as ArrayBuffer).toString() : file)

describe('gameFiles', () => {
  let caches: ReturnType<typeof fakeCaches>
  beforeEach(() => {
    caches = fakeCaches()
    vi.stubGlobal('caches', caches)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('sent'))
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    window.localStorage.clear()
  })

  it('fetches a file once, and has it the next time', async () => {
    expect(read(await gameFiles(() => FOLDER)(name(1)))).toBe('sent')
    expect(fetch).toHaveBeenCalledExactlyOnceWith(FOLDER + name(1))
    expect(
      caches.stores
        .get('game-files')!
        .get(`/${name(1)}`)!
        .headers.get('X-Size')
    ).toBe('4')

    expect(read(await gameFiles(() => FOLDER)(name(1)))).toBe('sent')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it.each(['key.bin', 'index.bin', `../${name(1)}`, `${name(1)}?`, name(1).toUpperCase(), 7, undefined])(
    'neither fetches nor keeps %s',
    async (asked) => {
      expect(await gameFiles(() => FOLDER)(asked)).toEqual({ status: 400 })
      expect(fetch).not.toHaveBeenCalled()
    }
  )

  it('says what the server answered, and keeps no refusal', async () => {
    const file = gameFiles(() => FOLDER)
    vi.mocked(fetch).mockResolvedValueOnce(new Response('no', { status: 403 }))
    expect(await file(name(1))).toEqual({ status: 403 })
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError('offline'))
    expect(await file(name(1))).toEqual({ status: 0 })

    expect(caches.stores.get('game-files')!.size).toBe(0)
    expect(read(await file(name(1)))).toBe('sent')
  })

  it('asks again after as long as the server says, unless that is too long', async () => {
    vi.useFakeTimers()
    try {
      const busy = (wait: string) => new Response(null, { status: 429, headers: { 'Retry-After': wait } })
      vi.mocked(fetch).mockResolvedValueOnce(busy('2')).mockResolvedValueOnce(busy('0'))
      const asked = gameFiles(() => FOLDER)(name(1))
      await vi.advanceTimersByTimeAsync(1999)
      expect(fetch).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(1001)
      expect(read(await asked)).toBe('sent')
      expect(fetch).toHaveBeenCalledTimes(3)

      vi.mocked(fetch).mockResolvedValueOnce(busy('9999'))
      expect(await gameFiles(() => FOLDER)(name(2))).toEqual({ status: 429 })
    } finally {
      vi.useRealTimers()
    }
  })

  it('has eight on the way at most, and brings all of them, failures between', async () => {
    let on = 0
    let most = 0
    vi.mocked(fetch).mockImplementation(async (address) => {
      most = Math.max(most, ++on)
      await new Promise((done) => setTimeout(done, 1))
      on -= 1
      if (String(address).endsWith(name(3))) throw new TypeError('offline')
      return new Response('sent')
    })
    const file = gameFiles(() => FOLDER)
    const all = await Promise.all(Array.from({ length: 30 }, (_, number) => file(name(number))))

    expect(most).toBe(8)
    expect(all.filter((one) => 'bytes' in one)).toHaveLength(29)
    expect(read(await file(name(40)))).toBe('sent')
  })

  it('begins anew rather than keep more than 600 MB', async () => {
    caches.stores.set('else', new Map())
    caches.stores.set(
      'game-files',
      new Map([
        ['/a', sized(300 * MIB)],
        ['/b', sized(300 * MIB - 8)],
      ])
    )
    const kept = () => [...caches.stores.get('game-files')!.keys()]
    const file = gameFiles(() => FOLDER)
    for (const number of [1, 2]) await file(name(number))
    await vi.waitFor(() => expect(kept()).toEqual(['/a', '/b', `/${name(1)}`, `/${name(2)}`]))

    for (const number of [3, 4]) expect(read(await file(name(number)))).toBe('sent')
    await vi.waitFor(() => expect(kept()).toEqual([`/${name(3)}`, `/${name(4)}`]))
    expect(caches.stores.has('else')).toBe(true)
  })

  it('plays from the server where nothing may or can be kept', async () => {
    chooseToKeep('game-files', false)
    expect(read(await gameFiles(() => FOLDER)(name(1)))).toBe('sent')
    expect(caches.stores.size).toBe(0)
    chooseToKeep('game-files', true)

    vi.stubGlobal('caches', { ...caches, open: async () => Promise.reject(new Error('denied')) })
    expect(read(await gameFiles(() => FOLDER)(name(1)))).toBe('sent')
    const broken = {
      keys: async () => [],
      match: () => Promise.reject(new Error()),
      put: () => Promise.reject(new Error()),
    }
    vi.stubGlobal('caches', { ...caches, open: async () => broken })
    expect(read(await gameFiles(() => FOLDER)(name(1)))).toBe('sent')
    // Not there on a plain http page.
    vi.stubGlobal('caches', undefined)
    expect(read(await gameFiles(() => FOLDER)(name(1)))).toBe('sent')
  })

  it('forgets all of the game and nothing else', async () => {
    for (const store of ['game-files', 'else']) caches.stores.set(store, new Map())
    await forgetGameFiles()

    expect([...caches.stores.keys()]).toEqual(['else'])
  })
})
