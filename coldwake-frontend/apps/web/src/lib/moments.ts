import type { Course } from '@/lib/matchCourse'
import { TURNS_A_SECOND } from '@/lib/matches'

/** What is marked along a match, in the order a legend shows it. */
export const KINDS = ['promotion', 'hunt', 'superweapon', 'defeat'] as const
export type Kind = (typeof KINDS)[number]

/** Something a player did or that happened to them. A hunt has `count` builders of seat `of` in it, up to second
 *  `until`, and `last` when it left them with none. */
export type Moment = { seat: number; at: number } & (
  | { kind: 'promotion'; rank: number }
  | { kind: 'hunt'; of: number; count: number; until: number; last: boolean }
  | { kind: 'superweapon' }
  | { kind: 'defeat' }
)

/** A builder of seat `of` that `seat` destroyed. `left` is how many the other had then, where the game counted. */
export type Kill = { seat: number; at: number; of: number; left?: number }

// Builders destroyed no farther apart than this are one hunt.
const APART = 60

/** The hunts among the builders destroyed: two or more of the same player's in a row, or one that was their last. */
export function huntsIn(kills: Kill[]): Moment[] {
  const rows: Kill[][] = []
  for (const kill of [...kills].sort((a, b) => a.at - b.at)) {
    const row = rows.find(
      (each) => each[0].seat === kill.seat && each[0].of === kill.of && kill.at - each.at(-1)!.at <= APART
    )
    if (row) row.push(kill)
    else rows.push([kill])
  }
  return rows.flatMap((row): Moment[] => {
    const last = row.some(({ left }) => left === 0)
    if (row.length < 2 && !last) return []
    const [{ seat, of, at }] = row
    return [{ kind: 'hunt', seat, at, of, count: row.length, until: row.at(-1)!.at, last }]
  })
}

/** Everything marked in a match, from what the game said when it played the replay again. */
export function momentsOf({ seats }: Course): Moment[] {
  const at = (turn: number) => turn / TURNS_A_SECOND
  return seats
    .flatMap(({ seat, promotions, kills, superweapons, defeated }): Moment[] => [
      ...promotions.map(({ turn, rank }) => ({ kind: 'promotion' as const, seat, at: at(turn), rank })),
      ...huntsIn(kills.map(({ turn, seat: of, left }) => ({ seat, of, left, at: at(turn) }))),
      ...superweapons.map(({ turn }) => ({ kind: 'superweapon' as const, seat, at: at(turn) })),
      ...(defeated === null ? [] : [{ kind: 'defeat' as const, seat, at: at(defeated) }]),
    ])
    .sort((a, b) => a.at - b.at)
}
