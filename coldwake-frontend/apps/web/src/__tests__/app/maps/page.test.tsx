import MapPage, { generateMetadata as titleOfMap } from '@/app/(site)/maps/[key]/page'
import MapsPage, { generateMetadata } from '@/app/(site)/maps/page'

import { match } from '../../support/matches'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ maps: vi.fn(), map: vi.fn(), matches: vi.fn(), matchStatistics: vi.fn() }))
vi.mock('@/lib/getSession', () => ({ getLanguage: async () => 'en' }))
vi.mock('@/lib/serverApi', () => ({ serverApi: async () => api }))
const gamePicture = vi.hoisted(() => vi.fn())
vi.mock('@/lib/gamePictures', () => ({ gamePicture }))
vi.mock('next/navigation', () => ({
  usePathname: () => '/maps/lone%20eagle',
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  notFound: () => {
    throw new Error('not found')
  },
}))

const asking = (asked = {}) => ({
  params: Promise.resolve({ key: 'lone%20eagle' }),
  searchParams: Promise.resolve(asked),
})
const EAGLE = {
  key: 'lone eagle',
  name: 'Lone Eagle',
  matches: 12,
  turns: 30 * 600,
  most_players: 4,
  sides: [
    { side: 'usa', played: 12, won: 9 },
    { side: 'china', played: 9, won: 1 },
  ],
  best: [{ id: 'ann', username: 'Ann', played: 5, won: 4 }],
  weeks: [{ week: '2026-12-28', matches: 12 }],
  spread: [{ minutes: 10, matches: 12 }],
}

describe('MapsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    gamePicture.mockReturnValue(undefined)
    api.maps.mockResolvedValue({ data: [{ key: 'lone eagle', name: 'Lone Eagle', matches: 3 }] })
  })

  it('leads to every map played, with its picture or its initials', async () => {
    const { container, unmount } = render(await MapsPage())
    expect(screen.getByRole('link', { name: 'Lone Eagle' }).getAttribute('href')).toBe('/maps/lone%20eagle')
    expect(screen.getByRole('listitem').textContent).toBe('LELone Eagle3 matches')
    expect(gamePicture).toHaveBeenCalledWith('maps/lone eagle')
    unmount()

    gamePicture.mockReturnValue('/there.webp')
    const { container: again } = render(await MapsPage())
    expect(container.querySelector('li img')).toBeNull()
    expect(again.querySelector('li img')!.getAttribute('src')).toBe('/there.webp')
  })

  it('says so when there is none', async () => {
    api.maps.mockResolvedValue({ data: undefined })
    render(await MapsPage())
    expect(screen.queryByRole('listitem')).toBeNull()
    expect(screen.getByText('No match yet, so no map.')).toBeTruthy()
    expect(await generateMetadata()).toEqual({ title: 'Maps' })
  })
})

describe('MapPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.map.mockResolvedValue({ data: EAGLE })
    api.matchStatistics.mockResolvedValue({ data: undefined })
    api.matches.mockResolvedValue({ data: { results: [match()], total_pages: 1, count: 1 } })
  })

  it('says how it is played, who wins on it, and who plays it best', async () => {
    render(await MapPage(asking()))

    expect(api.map).toHaveBeenCalledWith('lone eagle')
    const figures = [...document.querySelectorAll('dl > div dd')].map((each) => each.textContent)
    expect(figures).toEqual(['12', '10:00', '4'])
    const best = within(screen.getByRole('region', { name: 'Won most often' }))
    expect(best.getByRole('link', { name: 'Ann' }).getAttribute('href')).toBe('/players/ann')
    expect(screen.getByRole('region', { name: 'Matches a week' })).toBeTruthy()
    expect(screen.getByRole('list', { name: 'How long matches last' }).textContent).toBe('1012')
    // China won one of nine: too few to give a rate.
    const rates = within(screen.getByRole('region', { name: 'Sides' }))
      .getAllByRole('row')
      .slice(1)
    expect(rates.map((row) => row.lastElementChild!.textContent)).toEqual(['75%', '–'])
  })

  it('offers the formats there have been', async () => {
    api.matchStatistics.mockResolvedValue({ data: { formats: [{ format: '1v1', matches: 5 }] } })
    render(await MapPage(asking()))
    fireEvent.click(screen.getByRole('button', { name: /^Format:/ }))
    expect(screen.getByRole('option', { name: '1v1 (5)' })).toBeTruthy()
  })

  it('lists its matches alone, narrowed as the address says', async () => {
    render(await MapPage(asking({ side: 'gla', map: 'another', page: '2' })))
    expect(api.matches).toHaveBeenCalledWith({
      side: 'gla',
      map: ['lone eagle'],
      page: 2,
      page_size: 25,
      exclude: ['statistics', 'replay'],
    })
    expect(screen.queryByRole('button', { name: /^Map:/ })).toBeNull()
  })

  it('stands without matches or anybody who won often enough', async () => {
    api.map.mockResolvedValue({ data: { ...EAGLE, best: [] } })
    api.matches.mockResolvedValue({ data: undefined })
    render(await MapPage(asking()))
    expect(screen.getByText('No match like that.')).toBeTruthy()
  })

  it('is titled by its name, and not found where nobody played it', async () => {
    expect(await titleOfMap(asking())).toEqual({ title: 'Lone Eagle' })
    api.map.mockResolvedValue({ data: undefined })
    await expect(MapPage(asking())).rejects.toThrow('not found')
  })
})
