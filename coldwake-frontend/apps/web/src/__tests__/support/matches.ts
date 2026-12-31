import type { ApiType } from '@coldwake-server/api'

type Match = ApiType<'Match'>

const WHEN = { created_at: '2027-01-02T10:00:00Z', updated_at: '2027-01-02T10:00:00Z' }

export const seat = (number: number, changed: Partial<ApiType<'MatchPlayer'>> = {}): ApiType<'MatchPlayer'> => ({
  id: `s${number}`,
  seat: number,
  team: number,
  faction: 'USA',
  user: null,
  username: null,
  name: '',
  computer: false,
  rating_before: null,
  rating_after: null,
  ...WHEN,
  ...changed,
})

export const ANN = seat(0, { user: 'ann', username: 'Ann', rating_before: 1500, rating_after: 1516 })
export const BEN = seat(1, { user: 'ben', username: 'Ben', faction: 'China', rating_before: 1500, rating_after: 1484 })

export const match = (changed: Partial<Match> = {}): Match => ({
  id: 'm1',
  status: 'confirmed',
  map: 'Tournament Desert',
  rules: 'cash 10000',
  turns: 30 * 545,
  winning_team: 0,
  quick: true,
  rated: true,
  format: '1v1',
  with_computers: false,
  players: [ANN, BEN],
  replay: null,
  watchable: 'no',
  statistics: [],
  ...WHEN,
  ...changed,
})

export const rating = (changed: Partial<ApiType<'Rating'>> = {}): ApiType<'Rating'> => ({
  id: 'r1',
  user: 'ann',
  username: 'Ann',
  kind: 'quick_1v1',
  season: '',
  points: 1516,
  wins: 3,
  losses: 1,
  ...WHEN,
  ...changed,
})

/** What Ann's game counted of her. */
export const statistics = (changed: Partial<Match['statistics'][number]> = {}): Match['statistics'][number] => ({
  seat: 0,
  promotions: [{ rank: 2, turn: 30 * 90 }],
  powers: [{ name: 'SCIENCE_CashBounty1', turn: 30 * 91 }],
  builders_killed: 3,
  income: [1000, 3000],
  ...changed,
})

/** What a match's replay, played again, says of a seat: a value every ten seconds. */
export const courseSeat = (number: number, changed: Partial<ApiType<'CourseSeat'>> = {}): ApiType<'CourseSeat'> => ({
  seat: number,
  faction: 'ChinaTankGeneral',
  color: '#ff0000',
  defeated: null,
  promotions: [],
  powers: [],
  superweapons: [],
  power: [],
  kills: [],
  builders_killed: 0,
  army: [0, 500, 1500],
  money: [10_000, 9000, 8000],
  earned: [0, 100, 200],
  units: [1, 2, 3],
  buildings: [1, 1, 2],
  destroyed: [0, 0, 4],
  lost: [0, 1, 1],
  experience: [0, 0, 60],
  ...changed,
})

/** What each row of the page's tables reads as, headers included. */
export const rowsIn = (scope: ParentNode) =>
  [...scope.querySelectorAll('tr')].map((row) => [...row.children].map((cell) => cell.textContent))
