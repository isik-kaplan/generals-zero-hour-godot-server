import LeaderboardPage, { generateMetadata } from '@/app/(site)/leaderboard/page'

import { rating, rowsIn } from '../../support/matches'
import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ratings = vi.hoisted(() => vi.fn())
vi.mock('@/lib/getSession', () => ({ getLanguage: async () => 'en' }))
vi.mock('@/lib/serverApi', () => ({ serverApi: async () => ({ ratings }) }))

const show = async (asked = {}) => render(await LeaderboardPage({ searchParams: Promise.resolve(asked) }))
const current = () => screen.getAllByRole('link').filter((link) => link.getAttribute('aria-current') === 'page')

describe('LeaderboardPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-02-01T00:00:00Z'), toFake: ['Date'] })
    ratings.mockResolvedValue({
      data: {
        results: [rating(), rating({ id: 'r2', user: 'ben', username: 'Ben', points: 1484, wins: 0, losses: 0 })],
        total_pages: 3,
      },
    })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('ranks the overall ratings, each leading to its player', async () => {
    const { container } = await show()

    expect(ratings).toHaveBeenCalledWith({ season: '', page: 1, page_size: 25 })
    expect(rowsIn(container)).toEqual([
      ['Rank', 'Player', 'Rating', 'Matches', 'Wins', 'Losses', 'Win rate', 'Last rated match'],
      ['1', 'Ann', '1516', '4', '3', '1', '75%', 'Jan 2, 2027'],
      ['2', 'Ben', '1484', '0', '0', '0', '0%', 'Jan 2, 2027'],
    ])
    expect(screen.getByRole('link', { name: 'Ann' }).getAttribute('href')).toBe('/players/ann')
    expect(current().map((link) => link.textContent)).toEqual(['Overall'])
    expect(screen.getByRole('region', { name: 'Overall' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'This season, 2027-Q1' }).getAttribute('href')).toBe(
      '/leaderboard?season=2027-Q1'
    )
    expect(screen.getByRole('link', { name: 'Next page' }).getAttribute('href')).toBe('?page=2')
  })

  it('counts on from the pages before, within a season', async () => {
    const { container } = await show({ season: '2027-Q1', page: '2' })

    expect(ratings).toHaveBeenCalledWith({ season: '2027-Q1', page: 2, page_size: 25 })
    expect(rowsIn(container)[1][0]).toBe('26')
    expect(current().map((link) => link.textContent)).toEqual(['This season, 2027-Q1'])
    expect(screen.getByRole('region', { name: '2027-Q1' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Previous page' }).getAttribute('href')).toBe('?season=2027-Q1&page=1')
  })

  it.each([[{ data: { results: [], total_pages: 0 } }], [{ data: undefined }]])(
    'says so when empty',
    async (answer) => {
      ratings.mockResolvedValue(answer)
      await show({ season: ['a', 'b'] })

      expect(ratings).toHaveBeenLastCalledWith({ season: '', page: 1, page_size: 25 })
      expect(screen.getByText('No rated quick match yet.')).toBeTruthy()
      expect(screen.queryByRole('link', { name: 'Next page' })).toBeNull()
    }
  )

  it('is titled for the browser tab', async () => {
    expect(await generateMetadata()).toEqual({ title: 'Leaderboard' })
  })
})
