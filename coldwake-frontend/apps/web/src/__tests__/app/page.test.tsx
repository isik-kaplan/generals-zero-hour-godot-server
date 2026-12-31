import HomePage from '@/app/(site)/page'
import { DOWNLOAD_PAGE } from '@/lib/matches'

import { match, rating, statistics } from '../support/matches'
import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
vi.mock('@/lib/getSession', () => ({
  getSession: (...args: unknown[]) => getSession(...args),
  getLanguage: async () => 'en',
}))
const CONFIG = vi.hoisted(() => ({
  ATTACHMENTS: { ENABLED: true },
  WEBHOOKS: { ENABLED: true },
  BILLING: { ENABLED: true },
}))
vi.mock('@/config/public', () => ({ CONFIG }))
const api = vi.hoisted(() => ({
  me: vi.fn(),
  matches: vi.fn(),
  ratings: vi.fn(),
  maps: vi.fn(),
  matchStatistics: vi.fn(),
}))
vi.mock('@/lib/serverApi', () => ({ serverApi: async () => api }))
const signup = vi.hoisted(() => ({ open: true }))
vi.mock('@/lib/signupOpen', () => ({ signupOpen: async () => signup.open }))

vi.mock('@/lib/gamePictures', () => ({ gamePicture: () => undefined }))

const DOWNLOAD = ['Download the game', DOWNLOAD_PAGE]
const JANE = { user: { id: '1', username: 'jd', display: 'Jane Doe', email: 'jane@test.test' } }
const EMPTY = [['All matches', '/matches']]

const asked = (
  fields: { is_staff?: boolean; is_superuser?: boolean; permissions?: string[]; applications_on?: boolean } = {}
) =>
  api.me.mockResolvedValue({
    data: { is_staff: false, is_superuser: false, permissions: [], applications_on: true, ...fields },
  })

const show = async () => render(await HomePage())
const links = () => screen.queryAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])

describe('HomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    signup.open = true
    getSession.mockResolvedValue(null)
    for (const read of [api.matches, api.ratings, api.maps, api.matchStatistics])
      read.mockResolvedValue({ data: undefined })
  })

  it('offers the download and an account to a visitor, and still stands with nothing to show', async () => {
    await show()

    expect(api.me).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Coldwake')
    expect(screen.getByText(/You need your own copy of the game. Not made, endorsed or supported by/)).toBeTruthy()
    expect(links()).toEqual([DOWNLOAD, ['Sign up', '/auth/signup'], ...EMPTY])
  })

  it('offers no signup while signups are closed', async () => {
    signup.open = false
    await show()

    expect(links()).toEqual([DOWNLOAD, ...EMPTY])
  })

  it.each([
    ['their apps', {}, [['Your apps', '/applications']]],
    [
      'the admin alone while there are no apps here',
      { is_superuser: true, applications_on: false },
      [['Admin', '/admin']],
    ],
    [
      'whichever part of the admin is theirs',
      { is_superuser: true, permissions: ['users:manage:user'] },
      [
        ['Your apps', '/applications'],
        ['Admin', '/admin'],
      ],
    ],
  ])('leads anybody signed in to %s', async (_what, fields, there) => {
    getSession.mockResolvedValue(JANE)
    asked(fields)
    await show()
    expect(screen.getByText('Signed in as Jane Doe.')).toBeTruthy()

    expect(links()).toEqual([DOWNLOAD, ...there, ...EMPTY])
  })

  it('leaves out what it could not ask the backend about', async () => {
    getSession.mockResolvedValue(JANE)
    api.me.mockResolvedValue({ data: undefined })
    await show()

    expect(links()).toEqual([DOWNLOAD, ...EMPTY])
  })

  it('shows the newest matches, the best players and the most played maps to anybody', async () => {
    api.matches.mockResolvedValue({ data: { results: [match()] } })
    api.ratings.mockResolvedValue({ data: { results: [rating()] } })
    api.maps.mockResolvedValue({
      data: Array.from({ length: 6 }, (_, n) => ({ key: `map ${n}`, name: `Map ${n}`, matches: 7 - n })),
    })
    await show()

    expect(api.matches).toHaveBeenCalledWith({ page_size: 8, exclude: ['statistics', 'replay'] })
    expect(api.ratings).toHaveBeenCalledWith({ season: '', page_size: 5 })
    const part = (name: string) => within(screen.getByRole('region', { name }))
    expect(part('Latest matches').getByRole('link', { name: 'Tournament Desert' })).toBeTruthy()
    const leader = part('Leading players').getByRole('link', { name: 'Ann' })
    expect(leader.getAttribute('href')).toBe('/players/ann')
    expect(leader.closest('li')!.textContent).toBe('1Ann3 won, 1 lostRating 1516')
    const maps = part('Most played maps').getAllByRole('listitem')
    expect(maps.map((each) => each.textContent)).toEqual([
      'M0Map 07 matches',
      'M1Map 16 matches',
      'M2Map 25 matches',
      'M3Map 34 matches',
      'M4Map 43 matches',
    ])
  })

  it('leads to the match most happened in, of those that can be watched', async () => {
    const busy = match({ id: 'busy', map: 'Cold Pass', statistics: [statistics()] })
    api.matches.mockImplementation(async ({ watchable }) => ({ data: { results: watchable ? [match(), busy] : [] } }))
    await show()

    expect(api.matches).toHaveBeenCalledWith({ page_size: 12, watchable: true, exclude: ['replay'] })
    expect(screen.getByRole('link', { name: 'Watch a match' }).getAttribute('href')).toBe('/matches/busy')
    const showcase = within(screen.getByRole('region', { name: 'Watch the match, not a video of it' }))
    expect(showcase.getByRole('figure').textContent).toContain('Cold Pass9:05')
    expect(showcase.getByRole('link').getAttribute('href')).toBe('/matches/busy')
  })

  it('leads to each side, with how often it won once that says something', async () => {
    api.matchStatistics.mockResolvedValue({
      data: {
        matches: 12,
        sides: [
          { side: 'usa', played: 12, won: 8 },
          { side: 'china', played: 9, won: 3 },
          { side: 'gla', played: 1, won: 1 },
        ],
      },
    })
    await show()

    const sides = within(screen.getByRole('region', { name: 'Sides' })).getAllByRole('listitem')
    expect(sides.map((each) => each.textContent)).toEqual([
      'USAPlayed 12 timesWon 67%',
      'ChinaPlayed 9 times',
      'GLAPlayed 1 time',
    ])
    expect(within(sides[2]).getByRole('link').getAttribute('href')).toBe('/matches?side=gla')
  })
})
