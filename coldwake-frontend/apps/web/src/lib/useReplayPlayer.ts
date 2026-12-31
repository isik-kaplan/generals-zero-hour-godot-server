import { type RefObject, useEffect, useRef, useState } from 'react'

import { createApi } from '@/lib/apiClients'
import { apiOrigin } from '@/lib/apiOrigin'
import { forgetGameFiles, gameFiles } from '@/lib/gameFiles'

import type { ApiType } from '@coldwake-server/api'

const PROTOCOL = 1

type Asked =
  | { type: 'pause'; on: boolean }
  | { type: 'speed'; value: number }
  | { type: 'jump'; step: number }
  | { type: 'view'; seat: number }
  | { type: 'music'; on: boolean }
  | { type: 'sound'; music: number; effects: number }

/** What to say when it cannot be watched: that something went wrong, that no player has the rules it needs, or that its
 *  map is not here or is another one of that name, or that this visitor asked for too much. */
export type Failure = 'broken' | 'noPlayer' | 'noMap' | 'busy'
const FAILURES = new Map<unknown, Failure>([
  ['rules', 'noPlayer'],
  ['map', 'noMap'],
])

/** Where the player is in the match. A `view` of -1 is through nobody's eyes, `rate` is frames in a second of the match,
 *  `reached` the speed this computer manages, `mismatch` that the match no longer follows the recording, `missing` how
 *  many of the game's files could not be had, and `jump` where it is on its way to, 0 when it is there. */
export type Playing = {
  frame: number
  frames: number
  rate: number
  paused: boolean
  view: number
  reached: number
  ended: boolean
  mismatch: boolean
  missing: number
  jump: number
}

/** Something that happened in the match: `seat` rose to `rank`, destroyed a builder of `of`, or was beaten. */
export type Mark = { step: number; seat: number } & (
  { kind: 'promotion'; rank: number } | { kind: 'builder'; of: number } | { kind: 'defeated' }
)

/** What somebody did on the picture, whose keys and mouse the page doesn't hear. */
export type Input = { what: 'move' | 'double' } | { what: 'key'; code: string }

class Busy extends Error {}

/** The answer, unless the server says this visitor asks for too much. */
function unlessBusy(response: Response): Response {
  if (response.status === 429) throw new Busy()
  return response
}

const pageOf = ({ address, rules }: ApiType<'WatchPass'>) => `${address}player/${rules}/index.html`

// Numbers alone are taken from the frame: a stranger's replay ran in it.
const count = (value: unknown) => Math.max(-1, Math.floor(Number(value)) || 0)
const MOST_MARKS = 500
function marksIn(said: unknown): Mark[] {
  if (!Array.isArray(said)) return []
  return said.slice(0, MOST_MARKS).flatMap((one): Mark[] => {
    const at = { step: count(one?.step), seat: count(one?.seat) }
    if (one?.kind === 'promotion') return [{ ...at, kind: 'promotion', rank: count(one.rank) }]
    if (one?.kind === 'builder') return [{ ...at, kind: 'builder', of: count(one.of) }]
    if (one?.kind === 'defeated') return [{ ...at, kind: 'defeated' }]
    return []
  })
}
const seatsIn = (said: unknown): number[] => (Array.isArray(said) ? said.map((one) => count(one?.seat)) : [])
const WIDESCREEN = 16 / 9
function shapeOf({ width, height }: { width?: unknown; height?: unknown }): number {
  const shape = Number(width) / Number(height)
  return shape >= 1 && shape <= 3 ? shape : WIDESCREEN
}
const tenths = (value: unknown) => count(Number(value) * 10) / 10

/** The game's player in a frame of its own origin, which can touch nothing of this site: it is spoken to in messages,
 *  and gets the replay's bytes rather than a way to ask for them. */
export function useReplayPlayer(
  match: string,
  frame: RefObject<HTMLIFrameElement | null>,
  act: (input: Input) => void
) {
  const [pass, setPass] = useState<ApiType<'WatchPass'>>()
  const [playing, setPlaying] = useState<Playing>()
  // Bytes of the game's files, while they load.
  const [loading, setLoading] = useState<{ done: number; total: number }>()
  // Width by height of the picture, which the player takes from the screen.
  const [shape, setShape] = useState(WIDESCREEN)
  // Whether the player can set how loud music and effects are; older ones only turn the music on and off.
  const [mixes, setMixes] = useState(false)
  const [marks, setMarks] = useState<Mark[]>([])
  // Whose view the replay holds, as far as the player can use them.
  const [seats, setSeats] = useState<number[]>([])
  const [failed, setFailed] = useState<Failure>()
  // Past the limit on the game's files: the match goes on without some.
  const [busy, setBusy] = useState(false)
  const startedAgain = useRef(false)
  const input = useRef(act)
  useEffect(() => {
    input.current = act
  })

  // Its origin is no address one could name, hence the star; nothing sent is a secret.
  const send = (message: object, bring: ArrayBuffer[] = []) =>
    frame.current?.contentWindow?.postMessage(message, '*', bring)

  async function newPass() {
    const { data, response } = await createApi(apiOrigin()).watch(match)
    unlessBusy(response)
    if (response.status === 403) await forgetGameFiles().catch(() => {})
    if (!data) throw new Error('No pass to watch with')
    return data
  }

  const close = () => {
    setPass(undefined)
    setPlaying(undefined)
    setLoading(undefined)
    setMarks([])
    setSeats([])
    setBusy(false)
  }

  /** Whatever goes wrong ends the player, and is said. */
  async function orFail(act: () => Promise<void>) {
    try {
      await act()
    } catch (error) {
      close()
      setFailed(error instanceof Busy ? 'busy' : 'broken')
    }
  }

  const open = () =>
    orFail(async () => {
      startedAgain.current = false
      setFailed(undefined)
      const given = await newPass()
      // A replay plays the same only under the rules it was recorded with, so there is a player for each.
      const player = given.rules === null ? undefined : unlessBusy(await fetch(pageOf(given)))
      if (!player || player.status === 404) return setFailed('noPlayer')
      if (!player.ok) throw new Error(`The player answered ${player.status}`)
      setPass(given)
    })

  useEffect(() => {
    if (!pass) return
    let folder = `${pass.address}game/`
    const file = gameFiles(() => folder)
    async function bringReplay({ replay: address }: ApiType<'WatchPass'>) {
      const response = unlessBusy(await fetch(address))
      if (!response.ok) throw new Error(`The replay's file answered ${response.status}`)
      const replay = await response.arrayBuffer()
      send({ type: 'open', replay, keeps: true }, [replay])
    }
    function hear({ source, data }: MessageEvent) {
      if (source !== frame.current?.contentWindow) return
      void orFail(async () => {
        switch (data?.type) {
          case 'ready':
            if (data.protocol !== PROTOCOL) throw new Error('Another version of the player')
            setShape(shapeOf(data))
            setMixes(data.sound === true)
            return bringReplay(pass!)
          case 'progress':
            return setLoading({ done: count(data.done), total: count(data.total) })
          case 'file': {
            // Whatever is asked for gets its answer: the player waits for one.
            const answer = await file(data.name)
            if ('status' in answer && answer.status === 429) setBusy(true)
            return send({ type: 'file', id: data.id, ...answer }, 'bytes' in answer ? [answer.bytes] : [])
          }
          case 'input':
            if (data.what === 'key') return input.current({ what: 'key', code: String(data.code) })
            if (data.what === 'move' || data.what === 'double') input.current({ what: data.what })
            return
          case 'views':
            return setSeats(seatsIn(data.list))
          case 'marks':
            return setMarks(marksIn(data.marks))
          case 'state':
            return setPlaying({
              frame: count(data.frame),
              frames: count(data.frames),
              rate: Math.max(1, count(data.rate)),
              paused: data.paused === true,
              view: count(data.view),
              reached: tenths(data.reached),
              ended: data.ended === true,
              mismatch: count(data.mismatch) > 0,
              missing: count(data.missing),
              jump: count(data.jump),
            })
          case 'pass-expired': {
            const { address } = await newPass()
            folder = `${address}game/`
            return send({ type: 'pass', base: address })
          }
          case 'error':
            if (data.reason === 'graphics' && !startedAgain.current) {
              // The browser took them away, as a busy computer's does in the first seconds. The new address is a new page.
              startedAgain.current = true
              close()
              return setPass(await newPass())
            }
            close()
            return setFailed(FAILURES.get(data.reason) ?? 'broken')
        }
      })
    }
    window.addEventListener('message', hear)
    return () => window.removeEventListener('message', hear)
    // Everything else it uses is made anew at every render and does the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pass])

  return {
    page: pass && pageOf(pass),
    seats,
    playing,
    loading,
    marks,
    shape,
    mixes,
    failed,
    busy,
    open,
    close,
    ask: (asked: Asked) => send(asked),
  }
}
