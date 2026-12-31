import { TURNS_A_SECOND } from '@/lib/matches'

import type { ApiType } from '@coldwake-server/api'

export type Course = ApiType<'Course'>
export type CourseSeat = Course['seats'][number]

/** What the charts of a match show, from top to bottom. */
export const MEASURES = ['army', 'money', 'income', 'units', 'buildings', 'destroyed', 'lost', 'experience'] as const
export type Measure = (typeof MEASURES)[number]

/** Income is what came in over this long, so a single supply drop is no mountain. */
export const INCOME_MINUTES = 3

/** What a seat earned in a minute, at each value: the average of the last few minutes, or of as many as there were. */
export function incomeOf({ earned }: CourseSeat, every: number): number[] {
  const window = Math.round((INCOME_MINUTES * 60) / every)
  return earned.map((_, index) => {
    const last = earned.slice(Math.max(0, index + 1 - window), index + 1)
    return Math.round((last.reduce((sum, each) => sum + each, 0) / (last.length * every)) * 60)
  })
}

/** One measure of a seat, with nothing after its defeat. */
export function valuesOf(seat: CourseSeat, measure: Measure, every: number): (number | null)[] {
  const values = measure === 'income' ? incomeOf(seat, every) : seat[measure]
  const end = seat.defeated === null ? Infinity : seat.defeated / TURNS_A_SECOND
  return values.map((value, index) => ((index + 1) * every <= end + every ? value : null))
}

/** Which value stands nearest to a turn. The first value is of `every` seconds, not of the start. */
export function valueAt(turn: number, { every, seats }: Course): number {
  const last = Math.max(...seats.map(({ army }) => army.length)) - 1
  return Math.min(last, Math.max(0, Math.round(turn / TURNS_A_SECOND / every) - 1))
}

/** What each seat did, in the shape a player's game tells it. */
export function statisticsOf({ every, seats }: Course): ApiType<'Match'>['statistics'] {
  const minute = Math.round(60 / every)
  return seats.map((seat) => ({
    ...seat,
    income: Array.from({ length: Math.floor(seat.earned.length / minute) }, (_, index) =>
      seat.earned.slice(index * minute, (index + 1) * minute).reduce((sum, each) => sum + each, 0)
    ),
  }))
}
