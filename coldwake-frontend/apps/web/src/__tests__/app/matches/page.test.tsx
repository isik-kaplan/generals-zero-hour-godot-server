import RecentMatchesPage, { generateMetadata } from '@/app/(site)/matches/page'

import { match } from '../../support/matches'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ matches: vi.fn(), matchStatistics: vi.fn(), maps: vi.fn(), player: vi.fn() }))
vi.mock('@/lib/getSession', () => ({ getLanguage: async () => 'en' }))
vi.mock('@/lib/serverApi', () => ({ serverApi: async () => api }))
const push = vi.hoisted(() => vi.fn())
const address = vi.hoisted(() => ({ search: '' }))
vi.mock('next/navigation', () => ({
  usePathname: () => '/matches',
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(address.search),
}))
const players = vi.hoisted(() => vi.fn())
const matchDays = vi.hoisted(() => vi.fn())
vi.mock('@/lib/apiClients', () => ({ createApi: () => ({ players, matchDays }) }))

const ANN_ID = '01a2c4ee-b025-77c5-8230-6ac9815c0736'
const BEN_ID = '01a2c4ee-b0b3-702f-9f80-d5d14294ea31'
const UNLISTED = ['statistics', 'replay']

const show = async (asked: Record<string, string | string[]> = {}) => {
  address.search = new URLSearchParams(
    Object.entries(asked).flatMap(([name, held]) => [held].flat().map((value) => [name, value]))
  ).toString()
  return render(await RecentMatchesPage({ searchParams: Promise.resolve(asked) }))
}

describe('RecentMatchesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.matches.mockResolvedValue({ data: { results: [match()], total_pages: 2, count: 26 } })
    api.matchStatistics.mockResolvedValue({
      data: {
        formats: [
          { format: '1v1', matches: 5 },
          { format: 'ffa4', matches: 2 },
        ],
      },
    })
    api.maps.mockResolvedValue({ data: [{ key: 'lone eagle', name: 'Lone Eagle', matches: 3 }] })
    api.player.mockImplementation(async (id: string) => ({
      data: id === ANN_ID ? { id, username: 'Ann' } : undefined,
    }))
  })

  it('lists every match at first, a page at a time', async () => {
    await show()

    expect(api.matches).toHaveBeenCalledWith({ page: 1, page_size: 25, exclude: UNLISTED })
    expect(screen.getByRole('link', { name: 'Tournament Desert' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Next page' }).getAttribute('href')).toBe('?page=2')
    expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull()
  })

  it('narrows them by all the address says, and keeps that on the next page', async () => {
    await show({
      formats: ['1v1', 'ffa4'],
      map: 'lone eagle',
      side: 'gla',
      result: 'decided',
      length: 'from_40',
      quick: 'true',
      with_computers: 'false',
      watchable: 'true',
      happened_from: '2027-01-01',
      happened_until: '2027-01-05',
      player: [ANN_ID, BEN_ID, 'nobody'],
      player_match: 'all',
    })

    const narrowing = {
      formats: ['1v1', 'ffa4'],
      map: ['lone eagle'],
      side: 'gla',
      result: 'decided',
      length: 'from_40',
      quick: true,
      with_computers: false,
      watchable: true,
      happened_from: '2027-01-01',
      happened_until: '2027-01-05',
      player: [ANN_ID, BEN_ID],
      player_match: 'all',
    }
    expect(api.matches).toHaveBeenCalledWith({ ...narrowing, page: 1, page_size: 25, exclude: UNLISTED })
    const next = new URL(screen.getByRole('link', { name: 'Next page' }).getAttribute('href')!, 'https://site.test')
    expect(next.searchParams.getAll('player')).toEqual([ANN_ID, BEN_ID])
    expect(next.searchParams.getAll('formats')).toEqual(['1v1', 'ffa4'])
    expect(next.searchParams.get('page')).toBe('2')
    expect(screen.getByText(/26 matches/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reset' })).toBeTruthy()
    // One who is gone has no name to show.
    expect(screen.getByRole('button', { name: 'Players: Ann' })).toBeTruthy()
  })

  it('offers only formats and maps somebody has played, with how often', async () => {
    await show()

    await userEvent.click(screen.getByRole('button', { name: /^Format/ }))
    expect(screen.getAllByRole('option').map((each) => each.textContent)).toEqual(['1v1 (5)', 'FFA 4 (2)'])
    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByRole('button', { name: /^Map/ }))
    expect(screen.getAllByRole('option').map((each) => each.textContent)).toEqual(['Lone Eagle (3)'])
  })

  const PEOPLE = [
    { id: ANN_ID, username: 'Ann' },
    { id: BEN_ID, username: 'Ben' },
  ]
  const asked = () => {
    const { searchParams } = new URL(push.mock.calls.at(-1)![0], 'https://site.test')
    return [searchParams.getAll('player'), searchParams.get('player_match')]
  }

  it('asks for a player who was found, and for both together once there are two', async () => {
    players.mockResolvedValue({ data: { results: PEOPLE, total_pages: 1 } })
    await show({ player: ANN_ID })

    await userEvent.click(screen.getByRole('button', { name: 'Players: Ann' }))
    expect(screen.queryByRole('checkbox', { name: 'All of them in one match' })).toBeNull()
    await userEvent.type(screen.getByRole('searchbox'), 'be')
    await userEvent.click(await screen.findByRole('option', { name: 'Ben' }))

    expect(players).toHaveBeenLastCalledWith({ search: 'be', page: 1, page_size: 25 })
    expect(asked()).toEqual([[ANN_ID, BEN_ID], 'all'])
  })

  it('takes a player off again, one or all of them', async () => {
    players.mockResolvedValue({ data: { results: PEOPLE, total_pages: 1 } })
    await show({ player: ANN_ID })

    await userEvent.click(screen.getByRole('button', { name: 'Players: Ann' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Ann' }))
    expect(asked()[0]).toEqual([])
    push.mockClear()
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(asked()).toEqual([[], null])
  })

  it('keeps asking for any of them when a third joins, who is named before the page is there', async () => {
    const carl = { id: '01a2c4ee-b0b3-702f-9f80-d5d14294ea32', username: 'Carl' }
    players.mockResolvedValue({ data: { results: [...PEOPLE, carl], total_pages: 1 } })
    api.player.mockImplementation(async (id: string) => ({ data: PEOPLE.find((each) => each.id === id) }))
    const { rerender } = await show({ player: [ANN_ID, BEN_ID] })

    await userEvent.click(screen.getByRole('button', { name: 'Players: Ann +1' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Carl' }))
    expect(asked()).toEqual([[ANN_ID, BEN_ID, carl.id], null])

    address.search = push.mock.calls.at(-1)![0].split('?')[1]
    const searchParams = Promise.resolve({ player: [ANN_ID, BEN_ID] })
    rerender(await RecentMatchesPage({ searchParams }))
    expect(screen.getByRole('button', { name: 'Players: Ann +2' })).toBeTruthy()
  })

  it('marks the days that had a match, as this visitor counts days', async () => {
    matchDays.mockResolvedValueOnce({ data: undefined }).mockResolvedValue({ data: { days: ['2027-01-02'] } })
    await show({ happened_from: '2027-01-01', happened_until: '2027-01-05' })
    await userEvent.click(screen.getByRole('button', { name: /Jan 1/ }))
    await waitFor(() => expect(matchDays).toHaveBeenCalledWith('2027-01', expect.any(String)))
  })

  it('lets any of several players do instead', async () => {
    players.mockResolvedValue({ data: { results: PEOPLE, total_pages: 1 } })
    api.player.mockImplementation(async (id: string) => ({ data: { id, username: id === ANN_ID ? 'Ann' : 'Ben' } }))
    await show({ player: [ANN_ID, BEN_ID], player_match: 'all' })

    await userEvent.click(screen.getByRole('button', { name: 'Players: Ann +1' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'All of them in one match' }))

    expect(asked()).toEqual([[ANN_ID, BEN_ID], null])
  })

  it('says so when no match is like that, or there is none at all', async () => {
    api.matches.mockResolvedValue({ data: { results: [], total_pages: 0, count: 0 } })
    await show({ side: 'usa' })
    expect(screen.getByText('No match like that.')).toBeTruthy()

    for (const read of Object.values(api)) read.mockResolvedValue({ data: undefined })
    await show()
    expect(screen.getByText('No match yet.')).toBeTruthy()
  })

  it('is titled for the browser tab', async () => {
    expect(await generateMetadata()).toEqual({ title: 'Matches' })
  })
})
