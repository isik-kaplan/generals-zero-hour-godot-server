import { MatchRows } from '@/components/app-matches/MatchRows'

import { ANN, BEN, match, rowsIn, seat } from '../../support/matches'
import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const rows = (matches: ReturnType<typeof match>[], of?: string) => {
  const { container } = render(<MatchRows matches={matches} of={of} />)
  return rowsIn(container).slice(1)
}
const people = (...teams: number[]) =>
  teams.map((team, n) => seat(n, { team, user: `u${n}`, username: `P${n}`, faction: 'GLA' }))
/** The two sides' columns of one match. */
const sides = (changed: Parameters<typeof match>[0], of?: string) => rows([match(changed)], of)[1].slice(2, 4)

describe('MatchRows', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime('2027-01-03T12:00:00Z')
  })
  afterEach(() => vi.useRealTimers())

  it('lists matches by day, the same columns in every row', () => {
    const { container } = render(
      <MatchRows matches={[match({ created_at: '2027-01-03T08:15:00Z', winning_team: null }), match()]} />
    )

    expect(rowsIn(container)).toEqual([
      ['Map', 'Format', 'Side 1', 'Side 2', 'Result', 'Length', 'Time', 'Watch'],
      ['Today'],
      [
        'Tournament Desert',
        '1v1',
        'USAAnn',
        'ChinaBen',
        'No winner',
        '9:05',
        'Match on Tournament Desert, Today, 8:15 AM',
        '',
      ],
      ['Yesterday'],
      [
        'Tournament Desert',
        '1v1',
        'USAAnnWon',
        'ChinaBen',
        '',
        '9:05',
        'Match on Tournament Desert, Yesterday, 10:00 AM',
        '',
      ],
    ])
  })

  it('leads to the map, the players and the match', () => {
    render(<MatchRows matches={[match()]} />)

    const to = (name: string | RegExp) => screen.getByRole('link', { name }).getAttribute('href')
    expect(to('Tournament Desert')).toBe('/maps/tournament%20desert')
    expect(to('Ann')).toBe('/players/ann')
    expect(to(/^Match on Tournament Desert/)).toBe('/matches/m1')
  })

  it('offers to watch only what can be', () => {
    expect(
      rows([match({ watchable: 'yes' }), match({ id: 'm2', watchable: 'other_map' })]).map((row) => row[7])
    ).toEqual([undefined, 'Watch', ''])
  })

  it('says of a match without a winner why', () => {
    const [, none, disputed] = rows([
      match({ winning_team: null }),
      match({ id: 'm2', winning_team: null, status: 'disputed' }),
    ])
    expect([none[4], disputed[4]]).toEqual(['No winner', 'Disputed'])
  })

  it('names two of each side, and how many more there were', () => {
    expect(sides({ players: people(0, 0, 0, 1, 1, 1, 1) })).toEqual([
      'GLAP0WonGLAP1+1and 1 more: P2',
      'GLAP3GLAP4+2and 2 more: P5, P6',
    ])
  })

  it('puts the winner first among more than two sides, and never names a third', () => {
    expect(sides({ players: people(0, 1, 2, 3), winning_team: 2 })).toEqual(['GLAP2Won', 'GLAP0+2and 2 more: P1, P3'])
    expect(sides({ players: people(0, 1, 2), winning_team: null })).toEqual(['GLAP0', 'GLAP1+1and 1 more: P2'])
  })

  it("puts a player's own side first on their page", () => {
    expect(sides({ winning_team: 0 }, 'ben')).toEqual(['ChinaBen', 'USAAnnWon'])
  })

  it('never passes a guest, a computer or a deleted account off as a player with a page', () => {
    const players = [
      seat(0, { name: 'Ann' }),
      seat(1, { name: 'Hard computer', computer: true, team: 0 }),
      seat(2, { user: 'gone', team: 1 }),
      seat(3, { name: 'Robot', computer: true, team: 1 }),
    ]
    expect(sides({ players, winning_team: null })).toEqual([
      'USAAnnguestUSAComputer (hard)',
      'USADeleted accountUSAComputer',
    ])
    expect(screen.getAllByRole('link')).toHaveLength(2)
  })

  it('says the faction to whoever hovers its sign, known or not', () => {
    render(<MatchRows matches={[match({ players: [ANN, { ...BEN, faction: 'ChinaTankGeneral' }] })]} />)
    expect(screen.getByTitle('USA')).toBeTruthy()
    expect(screen.getByTitle('China Tank')).toBeTruthy()
    render(<MatchRows matches={[match({ players: [{ ...ANN, faction: 'Boss' }] })]} />)
    expect(screen.getByTitle('Boss').querySelector('circle')).toBeTruthy()
  })
})
