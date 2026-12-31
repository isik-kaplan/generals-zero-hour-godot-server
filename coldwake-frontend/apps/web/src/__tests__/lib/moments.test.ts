import { type Kill, huntsIn, momentsOf } from '@/lib/moments'

import { courseSeat } from '../support/matches'
import { describe, expect, it } from 'vitest'

const kill = (at: number, changed: Partial<Kill> = {}): Kill => ({ seat: 0, of: 1, at, left: 3, ...changed })
const told = (kills: Kill[]) =>
  huntsIn(kills).map((hunt) => hunt.kind === 'hunt' && [hunt.at, hunt.until, hunt.count, hunt.last])

describe('huntsIn', () => {
  it('takes builders destroyed within a minute of each other as one hunt, and leaves single ones out', () => {
    expect(told([kill(10), kill(70), kill(130), kill(191), kill(400), kill(300)])).toEqual([[10, 130, 3, false]])
  })

  it('takes a single one that was their last', () => {
    expect(told([kill(10, { left: 0 }), kill(200, { left: 1 }), kill(201, { left: 0 })])).toEqual([
      [10, 10, 1, true],
      [200, 201, 2, true],
    ])
  })

  it('keeps hunts of others and by others apart', () => {
    expect(told([kill(10), kill(11, { of: 2 }), kill(12, { seat: 2 })])).toEqual([])
    expect(huntsIn([kill(10), kill(11, { of: 2 }), kill(12), kill(13, { of: 2 })])).toMatchObject([
      { seat: 0, of: 1, count: 2 },
      { seat: 0, of: 2, count: 2 },
    ])
  })

  it('knows no last one where nobody counted', () => {
    expect(told([kill(10, { left: undefined })])).toEqual([])
  })
})

describe('momentsOf', () => {
  it('tells everything marked in a match, in order, in seconds', () => {
    const seats = [
      courseSeat(0, {
        promotions: [{ turn: 3000, rank: 2 }],
        superweapons: [{ turn: 6000, name: 'ScudStorm' }],
        kills: [{ turn: 1500, seat: 3, left: 0 }],
      }),
      courseSeat(3, { defeated: 1800 }),
    ]
    expect(momentsOf({ every: 10, seats })).toEqual([
      { kind: 'hunt', seat: 0, at: 50, of: 3, count: 1, until: 50, last: true },
      { kind: 'defeat', seat: 3, at: 60 },
      { kind: 'promotion', seat: 0, at: 100, rank: 2 },
      { kind: 'superweapon', seat: 0, at: 200 },
    ])
  })
})
