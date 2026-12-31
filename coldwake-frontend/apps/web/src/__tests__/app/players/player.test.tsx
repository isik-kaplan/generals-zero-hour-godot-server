import PlayerPage, { generateMetadata } from '@/app/(site)/players/[id]/page'

import { match, rating, rowsIn } from '../../support/matches'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ player: vi.fn(), matches: vi.fn(), matchStatistics: vi.fn(), maps: vi.fn() }))
vi.mock('@/lib/getSession', () => ({ getLanguage: async () => 'en' }))
vi.mock('@/lib/serverApi', () => ({ serverApi: async () => api }))
vi.mock('next/navigation', () => ({
  usePathname: () => '/players/ann',
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  notFound: () => {
    throw new Error('not found')
  },
}))

const BEN_ID = '01a2c4ee-b0b3-702f-9f80-d5d14294ea31'
const UNLISTED = ['statistics', 'replay']
const gamePicture = vi.hoisted(() => vi.fn())
vi.mock('@/lib/gamePictures', () => ({ gamePicture }))

const asking = (asked = {}) => ({ params: Promise.resolve({ id: 'ann' }), searchParams: Promise.resolve(asked) })
const show = async (asked = {}) => render(await PlayerPage(asking(asked)))
const table = (name: string) => rowsIn(screen.getByRole('region', { name }))

describe('PlayerPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    for (const read of [api.matchStatistics, api.maps]) read.mockResolvedValue({ data: undefined })
    api.player.mockResolvedValue({
      data: {
        id: 'ann',
        username: 'Ann',
        ratings: [
          rating({ id: 'old', season: '2026-Q4', points: 1400, wins: 0, losses: 2 }),
          rating({ id: 'new', season: '2027-Q1', points: 1600, wins: 3, losses: 0 }),
          rating(),
        ],
        factions: [{ faction: 'USA', played: 3, won: 2 }],
        weeks: [{ week: '2026-12-28', matches: 3 }],
      },
    })
    api.matches.mockResolvedValue({
      data: {
        results: [
          match(),
          match({ id: 'm2', winning_team: 1 }),
          match({ id: 'm3', winning_team: null }),
          match({ id: 'm4', winning_team: null, status: 'disputed' }),
        ],
        total_pages: 1,
      },
    })
  })

  it('shows the ratings, overall first and then the newest season', async () => {
    await show()

    expect(table('Ratings')).toEqual([
      ['Season', 'Rating', 'Wins', 'Losses', 'Win rate'],
      ['Overall', '1516', '3', '1', '75%'],
      ['2027-Q1', '1600', '3', '0', '100%'],
      ['2026-Q4', '1400', '0', '2', '0%'],
    ])
    expect(table('Factions')).toEqual([
      ['Faction', 'Wins', 'Losses', 'Win rate'],
      ['USA', '2', '1', '67%'],
    ])
  })

  it('says how often they win with each side, where they played it enough, and how much they play', async () => {
    const factions = [
      { faction: 'USA', played: 9, won: 2 },
      { faction: 'AmericaLaserGeneral', played: 1, won: 1 },
      { faction: 'GLA', played: 9, won: 9 },
    ]
    api.player.mockResolvedValue({
      data: { id: 'ann', username: 'Ann', ratings: [], factions, weeks: [{ week: '2026-12-28', matches: 19 }] },
    })
    await show()
    const cells = table('Sides').slice(1)
    expect(cells.map((row) => [row[0], row.at(-1)])).toEqual([
      ['USA', '30%'],
      ['China', '–'],
      ['GLA', '–'],
    ])
    expect(table('Matches a week')).toEqual([
      ['Week from', 'Matches'],
      ['Dec 28', '19'],
    ])
  })

  it('sums up how they do, beside the rating after each rated match', async () => {
    await show()

    const figures = [...document.querySelectorAll('dl > div')].map((each) => each.textContent)
    expect(figures).toEqual(['Rating1516', 'Matches3', 'Wins2', 'Win rate67%'])
    expect(api.matches).toHaveBeenCalledWith({ player: ['ann'], rated: true, page_size: 200, exclude: UNLISTED })
  })

  it('lists their matches by how each ended for them, theirs whatever the address says', async () => {
    await show({ page: '2', side: 'usa', player: BEN_ID })

    expect(api.matches).toHaveBeenCalledWith({
      player: ['ann'],
      side: 'usa',
      page: 2,
      page_size: 25,
      exclude: UNLISTED,
    })
    const rows = within(screen.getByRole('region', { name: 'Matches' })).getAllByRole('row')
    const results = rows.map((row) => row.children[4]?.textContent).filter(Boolean)
    expect(results).toEqual(['Result', 'No winner', 'Disputed'])
    expect(rows.filter((row) => /Ann.*won/i.test(row.children[2]?.textContent ?? ''))).toHaveLength(1)
  })

  it('offers the formats there have been', async () => {
    api.matchStatistics.mockResolvedValue({ data: { formats: [{ format: '1v1', matches: 5 }] } })
    await show()
    fireEvent.click(screen.getByRole('button', { name: /^Format:/ }))
    expect(screen.getByRole('option', { name: '1v1 (5)' })).toBeTruthy()
  })

  it('says what is not there yet', async () => {
    api.player.mockResolvedValue({ data: { id: 'ann', username: 'Ann', ratings: [], factions: [], weeks: [] } })
    api.matches.mockResolvedValue({ data: undefined })
    await show()

    for (const said of ['No match with a winner yet.', 'No match yet.']) expect(screen.getByText(said)).toBeTruthy()
    // Nothing of ratings for somebody without one.
    expect(screen.queryAllByText(/rating/i)).toEqual([])
    expect(gamePicture).not.toHaveBeenCalledWith(expect.stringContaining('General'))
  })

  it('wears the face of the general they play most, where this site has it', async () => {
    const factions = [
      { faction: 'USA', played: 9, won: 2 },
      { faction: 'ChinaTankGeneral', played: 2, won: 2 },
      { faction: 'GLAToxinGeneral', played: 3, won: 1 },
    ]
    api.player.mockResolvedValue({ data: { id: 'ann', username: 'Ann', ratings: [], factions, weeks: [] } })
    gamePicture.mockImplementation((name: string) => `/there/${name}`)
    const { container } = await show()

    const worn = [...container.querySelectorAll('header img')].map((img) => img.getAttribute('src'))
    // Behind it, the side they play most.
    expect(worn).toEqual(['/there/scenes/usa', '/there/generals/GLAToxinGeneral'])
  })

  it('is not found for somebody without a finished match', async () => {
    api.player.mockResolvedValue({ data: undefined })

    await expect(PlayerPage(asking())).rejects.toThrow('not found')
  })

  it('is titled by their name', async () => {
    expect(await generateMetadata(asking())).toEqual({ title: 'Ann' })
  })
})
