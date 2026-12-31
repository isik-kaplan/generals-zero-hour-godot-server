import DisputedMatchesPage from '@/app/admin/disputed-matches/page'

import { rowsIn } from '../../../support/matches'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ me: vi.fn(), disputedMatches: vi.fn() }))
vi.mock('@/lib/getSession', () => ({ getLanguage: async () => 'en' }))
vi.mock('@/lib/serverApi', () => ({ serverApi: async () => api }))
vi.mock('@/config/public', () => ({ CONFIG: { DOMAIN: 'example.test' } }))
vi.mock('next/headers', () => ({ headers: async () => new Headers({ host: 'admin.example.test' }) }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('not found')
  },
}))

const claim = (id: string, username: string, more = {}) => ({
  id,
  username,
  map: 'Lone Eagle',
  rules: '10000 money',
  winning_team: 0,
  turns: 9000,
  decided_turn: 8970,
  checksum: 255,
  ...more,
})
const show = async (asked = {}) => render(await DisputedMatchesPage({ searchParams: Promise.resolve(asked) }))

describe('DisputedMatchesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.me.mockResolvedValue({ data: { is_staff: true, permissions: [] } })
    api.disputedMatches.mockResolvedValue({
      data: {
        total_pages: 3,
        results: [
          {
            id: 'm1',
            map: 'Lone Eagle',
            differs: ['winning_team', 'checksum'],
            created_at: '2027-01-03T10:00:00Z',
            reports: [
              claim('r1', 'Ann'),
              claim('r2', 'Ben', { winning_team: null, decided_turn: null, checksum: 0xdeadbeef }),
            ],
          },
        ],
      },
    })
  })

  it('shows each claim in a row, under what they differ in and the way to the match', async () => {
    await show({ page: '2' })

    expect(api.disputedMatches).toHaveBeenCalledWith({ page: 2, page_size: 25 })
    const [, ann, ben] = rowsIn(screen.getByRole('table'))
    expect(ann[0]).toMatch(/Differs: Winner, Checksum$/)
    expect(ann.slice(1)).toEqual(['Ann', 'Team 0', '5:00', '4:59', '000000ff', 'Lone Eagle', '10000 money'])
    expect(ben).toEqual(['Ben', 'No winner', '5:00', '–', 'deadbeef', 'Lone Eagle', '10000 money'])
    expect(screen.getByRole('link', { name: /2027/ }).getAttribute('href')).toBe('http://example.test/matches/m1')
  })

  it.each([undefined, { results: [], total_pages: 0 }])('says so when there is none', async (data) => {
    api.disputedMatches.mockResolvedValue({ data })
    await show()

    expect(screen.getByText('No disputed match.')).toBeTruthy()
  })

  it('is not found for anybody but staff', async () => {
    api.me.mockResolvedValue({ data: { is_staff: false, permissions: ['users:manage:user'] } })

    await expect(show()).rejects.toThrow('not found')
    expect(api.disputedMatches).not.toHaveBeenCalled()
  })
})
