import StatisticsPage, { generateMetadata } from '@/app/(site)/statistics/page'

import { rowsIn } from '../../support/matches'
import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ maps: vi.fn(), matchStatistics: vi.fn() }))
vi.mock('@/lib/getSession', () => ({ getLanguage: async () => 'en' }))
vi.mock('@/lib/serverApi', () => ({ serverApi: async () => api }))

const day = (ago: number) => new Date(Date.UTC(2027, 0, 31 - ago)).toISOString().slice(0, 10)
const side = (name: string, played: number, won: number) => ({ side: name, played, won })
const NOBODY = [side('usa', 0, 0), side('china', 0, 0), side('gla', 0, 0)]
/** Thirty days and ten weeks, the newest last, with the first match so long ago. */
const data = (days: number, weeks: number) => ({
  matches: 20,
  with_computers: 5,
  days: Array.from({ length: 30 }, (_, at) => ({ day: day(29 - at), matches: 30 - at === days ? 2 : 0 })),
  weeks: Array.from({ length: 10 }, (_, at) => ({
    week: day((9 - at) * 7),
    sides: 10 - at === weeks ? [side('usa', 10, 6), side('china', 9, 9), side('gla', 0, 0)] : NOBODY,
  })),
  formats: [{ format: '1v1', matches: 20 }],
  lengths: [{ length: 'from_40', matches: 20 }],
  spread: [
    { minutes: 0, matches: 5 },
    { minutes: 5, matches: 15 },
  ],
  sides: [side('usa', 20, 11)],
  factions: [{ faction: 'GLAToxinGeneral', played: 3, won: 3 }],
})
const table = (name: string) => rowsIn(screen.getByRole('region', { name }))

describe('StatisticsPage', () => {
  beforeEach(() => {
    api.maps.mockResolvedValue({ data: [{ key: 'lone eagle', name: 'Lone Eagle', matches: 20 }] })
  })

  it.each([
    [20, 6, 20, 6],
    // A new site's charts are no single bar.
    [2, 1, 14, 4],
  ])(
    'with a first match %i days and %i weeks ago draws %i days and %i weeks',
    async (days, weeks, dayRows, weekRows) => {
      api.matchStatistics.mockResolvedValue({ data: data(days, weeks) })
      render(await StatisticsPage())

      expect(table('Matches a day')).toHaveLength(dayRows + 1)
      expect(table('Win rate by week')).toHaveLength(weekRows + 1)
    }
  )

  it('gives a rate only from ten matches on, and leads from what it counts to the matches', async () => {
    api.matchStatistics.mockResolvedValue({ data: data(20, 6) })
    render(await StatisticsPage())

    expect(table('Win rate by week')[1].slice(1)).toEqual(['60%', '–', '–'])
    expect(table('Sides')[1]).toEqual(['USA', '20', '100%', '55%'])
    expect(table('Generals')[1]).toEqual(['GLA Toxin', '3', '100%', '–'])
    expect(within(screen.getByRole('list', { name: 'How long matches last' })).getAllByRole('listitem')).toHaveLength(2)
    const links = screen.getAllByRole('link').map((link) => link.getAttribute('href'))
    for (const address of ['/matches?formats=1v1', '/matches?length=from_40', '/maps/lone%20eagle'])
      expect(links).toContain(address)
  })

  it('stands without the maps', async () => {
    api.matchStatistics.mockResolvedValue({ data: data(20, 6) })
    api.maps.mockResolvedValue({ data: undefined })
    render(await StatisticsPage())
    expect(screen.getByText('No match yet.')).toBeTruthy()
  })

  it.each([undefined, { matches: 0 }])('says so while nothing is counted: %j', async (nothing) => {
    api.matchStatistics.mockResolvedValue({ data: nothing })
    render(await StatisticsPage())
    expect(screen.queryByRole('region')).toBeNull()
    expect(await generateMetadata()).toEqual({ title: 'Statistics' })
  })
})
