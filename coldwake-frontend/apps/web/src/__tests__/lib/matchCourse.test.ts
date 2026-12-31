import { incomeOf, statisticsOf, valueAt, valuesOf } from '@/lib/matchCourse'

import { courseSeat } from '../support/matches'
import { expect, it } from 'vitest'

it('averages the income of the last three minutes, or of what there was', () => {
  const earned = [...Array(18).fill(100), 1900]
  const income = incomeOf(courseSeat(0, { earned }), 10)
  expect(income.slice(0, 2)).toEqual([600, 600])
  // One earlier value of a hundred fell out of the three minutes.
  expect(income.at(-1)).toBe(1200)
})

it('shows nothing of a player after their defeat', () => {
  const seat = courseSeat(0, { defeated: 30 * 12, units: [1, 2, 0], earned: [60, 0, 0] })
  expect(valuesOf(seat, 'units', 10)).toEqual([1, 2, null])
  expect(valuesOf(seat, 'income', 10)).toEqual([360, 180, null])
  expect(valuesOf(courseSeat(0), 'units', 10)).toEqual([1, 2, 3])
})

it('finds the value nearest to a turn', () => {
  const course = { every: 10, seats: [courseSeat(0)] }
  expect([0, 30 * 14, 30 * 16, 30 * 900].map((turn) => valueAt(turn, course))).toEqual([0, 0, 1, 2])
})

it('tells it as a game does: what came in minute by minute', () => {
  const [told] = statisticsOf({ every: 10, seats: [courseSeat(3, { earned: Array(13).fill(5), builders_killed: 2 })] })
  expect(told).toMatchObject({ seat: 3, builders_killed: 2, income: [30, 30] })
})
