import SiteLayout from '@/app/(site)/layout'

import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.hoisted(() => vi.fn())
const signupOpen = vi.hoisted(() => vi.fn())
const config = vi.hoisted(() => ({ GAME_PICTURES: false }))
vi.mock('@/lib/getSession', () => ({ getSession, getLanguage: async () => 'en' }))
vi.mock('@/lib/signupOpen', () => ({ signupOpen }))
vi.mock('@/config/server', () => ({ serverConfig: () => config }))
vi.mock('@/lib/analytics', () => ({ analytics: () => undefined }))
vi.mock('@/lib/legalDocumentList', () => ({ legalDocuments: async () => [] }))
vi.mock('@/lib/sidebarState', () => ({ sidebarOpenHere: async () => true, sidebarFoldedHere: async () => [] }))
vi.mock('@/components/app-legal/SiteFooter', () => ({ SiteFooter: () => <footer>legal</footer> }))
vi.mock('@/components/app/DashboardShell', () => ({
  DashboardShell: ({ navItems, settings, guest, userName, children }: Record<string, never>) => (
    <div>
      <nav>
        {[
          ...(navItems as { href: string; label: string }[]),
          ...(settings ? [settings as { href: string; label: string }] : []),
        ].map((item) => (
          <a key={item.href} href={item.href}>
            {item.label}
          </a>
        ))}
      </nav>
      <header>
        {userName}
        {guest}
      </header>
      {children}
    </div>
  ),
}))

const PAGES = ['/', '/matches', '/leaderboard', '/maps', '/statistics']
const links = () => screen.getAllByRole('link').map((link) => link.getAttribute('href'))
const GAME_PICTURES = /Electronic Arts/

describe('SiteLayout', () => {
  beforeEach(() => {
    getSession.mockResolvedValue(null)
    signupOpen.mockResolvedValue(true)
    config.GAME_PICTURES = false
  })

  it.each([
    [true, ['/auth/login', '/auth/signup']],
    [false, ['/auth/login']],
  ])('lets a visitor in, and sign up only while that is open: %s', async (open, ways) => {
    signupOpen.mockResolvedValue(open)
    render(await SiteLayout({ children: <p>page</p> }))

    expect(links()).toEqual([...PAGES, ...ways])
    expect(screen.getByText('page')).toBeTruthy()
    expect(screen.queryByText(GAME_PICTURES)).toBeNull()
  })

  it('leads whoever is signed in to their profile', async () => {
    getSession.mockResolvedValue({ user: { display: 'Ann' } })
    render(await SiteLayout({ children: null }))
    expect(links()).toEqual([...PAGES, '/profile'])
    expect(screen.getByRole('banner').textContent).toBe('Ann')
  })

  it("says whose the game's pictures are where it shows any", async () => {
    config.GAME_PICTURES = true
    render(await SiteLayout({ children: null }))
    expect(screen.getByText(GAME_PICTURES)).toBeTruthy()
  })
})
