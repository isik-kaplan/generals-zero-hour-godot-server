import { endedFor, factionName, matchLength, numberedPlayers, powerName, seasonOf } from '@/lib/matches'

import { ANN, seat } from '../support/matches'
import { describe, expect, it } from 'vitest'

describe('matches', () => {
  it.each([
    [0, '0:00'],
    [29, '0:00'],
    [30 * 545, '9:05'],
    [30 * 3599, '59:59'],
    [30 * 3723, '1:02:03'],
  ])('reads %i turns as %s', (turns, length) => {
    expect(matchLength(turns)).toBe(length)
  })

  it.each([
    ['2027-01-01T00:00:00Z', '2027-Q1'],
    ['2027-03-31T23:59:59Z', '2027-Q1'],
    ['2027-04-01T00:00:00Z', '2027-Q2'],
    ['2026-12-31T23:59:59Z', '2026-Q4'],
  ])('puts %s in season %s', (day, season) => {
    expect(seasonOf(new Date(day))).toBe(season)
  })

  it('says how a match ended for a side', () => {
    expect([0, 1].map((team) => endedFor({ winning_team: 0 }, team))).toEqual(['won', 'lost'])
    expect(endedFor({ winning_team: null }, 0)).toBeNull()
  })
})

describe('powerName and factionName', () => {
  it.each([
    ['SCIENCE_CashBounty1', 'Cash Bounty'],
    ['Paladin', 'Paladin'],
  ])('reads the power %s as %s', (name, read) => expect(powerName(name)).toBe(read))

  it.each([
    ['America', 'USA'],
    ['AmericaAirForceGeneral', 'USA Air Force'],
    ['ChinaTankGeneral', 'China Tank'],
    ['GLA', 'GLA'],
    ['GLAToxinGeneral', 'GLA Toxin'],
    ['AmericaSuperWeaponGeneral', 'USA Superweapon'],
  ])('reads the faction %s as %s', (name, read) => expect(factionName(name)).toBe(read))
})

describe('numberedPlayers', () => {
  it('numbers computers by seat where a name occurs more than once, and nobody else', () => {
    const computer = (at: number, name: string) => seat(at, { name, computer: true })
    const players = [computer(5, 'Hard'), ANN, computer(2, 'Hard'), computer(3, 'Easy'), seat(4, { name: 'Hard' })]

    expect(numberedPlayers(players).map(({ name }) => name)).toEqual(['Hard 2', ANN.name, 'Hard 1', 'Easy', 'Hard'])
    expect(numberedPlayers([computer(1, 'Hard'), seat(2, { name: 'Hard' })])[0].name).toBe('Hard')
  })
})
