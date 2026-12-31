import { mayKeep } from '@/lib/storageChoices'

/** The cache, by the name the disclosure gives it. One for the players of all rules, which share most files. */
export const GAME_FILES = 'game-files'

// Named after what is in them, so a kept one is never out of date. The key and the index have other names and are never
// kept: without a pass, what lies here is of no use.
const NAME = /^[0-9a-f]{24}\.bin$/
const MOST_BYTES = 600 * 2 ** 20
const AT_A_TIME = 8
// Past the server's limit for a moment, a file is asked for again; past the hour's, the viewer is told.
const LONGEST_WAIT = 60

export type GameFile = { bytes: ArrayBuffer } | { status: number }

export async function forgetGameFiles() {
  // Not there on a plain http page.
  if (typeof caches !== 'undefined') await caches.delete(GAME_FILES)
}

async function openStore() {
  if (!mayKeep(GAME_FILES)) return
  const cache = await caches.open(GAME_FILES)
  const kept = await Promise.all((await cache.keys()).map((request) => cache.match(request)))
  return { cache, bytes: kept.reduce((sum, file) => sum + Number(file?.headers.get('X-Size')), 0) }
}

type Store = NonNullable<Awaited<ReturnType<typeof openStore>>>

/** Not waited for, and a full disk is no reason not to play. */
async function keep(store: Store, name: string, bytes: ArrayBuffer) {
  const file = new Response(bytes, { headers: { 'X-Size': String(bytes.byteLength) } })
  if (store.bytes + bytes.byteLength > MOST_BYTES) {
    // Begun anew, which also clears what a newer pack no longer has.
    store.bytes = 0
    await forgetGameFiles()
    store.cache = await caches.open(GAME_FILES)
  }
  store.bytes += bytes.byteLength
  await store.cache.put(`/${name}`, file)
}

/** The seconds to wait before asking again, or endless for an answer that is no matter of waiting. */
const waitOf = (response: Response) =>
  response.status === 429 ? Math.max(1, Number(response.headers.get('Retry-After'))) : Infinity

/** Brings the game's files, encrypted as the server has them, and keeps them for the next time: the player's frame has an
 *  origin of its own, and so nowhere to keep anything. Whatever is wrong with the store, the server is asked. */
export function gameFiles(folder: () => string) {
  const opened = openStore().catch(() => undefined)
  const waiting: (() => void)[] = []
  let running = 0

  async function bring(name: string): Promise<GameFile> {
    const store = await opened
    const kept = await store?.cache.match(`/${name}`).catch(() => undefined)
    if (kept) return { bytes: await kept.arrayBuffer() }
    let response = await fetch(folder() + name)
    for (let wait = waitOf(response); wait <= LONGEST_WAIT; wait = waitOf(response)) {
      await new Promise((over) => setTimeout(over, wait * 1000))
      response = await fetch(folder() + name)
    }
    if (!response.ok) return { status: response.status }
    const bytes = await response.arrayBuffer()
    if (store) void keep(store, name, bytes).catch(() => {})
    return { bytes }
  }

  /** The file, or why not: what the server answered, 0 for no answer. The name is the frame's word. */
  return async (name: unknown): Promise<GameFile> => {
    if (typeof name !== 'string' || !NAME.test(name)) return { status: 400 }
    if (running < AT_A_TIME) running += 1
    else await new Promise<void>((turn) => waiting.push(turn))
    return bring(name)
      .catch(() => ({ status: 0 }))
      .finally(() => {
        const next = waiting.shift()
        if (next) next()
        else running -= 1
      })
  }
}
