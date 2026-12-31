import AuthLayout from '@/app/auth/layout'

import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const config = vi.hoisted(() => ({ GAME_PICTURES: false }))
vi.mock('@/config/server', () => ({ serverConfig: () => config }))
vi.mock('@/lib/getSession', () => ({ getLanguage: async () => 'en' }))

const show = async () => render(await AuthLayout({ children: <p>content</p> }))

describe('AuthLayout', () => {
  beforeEach(() => {
    config.GAME_PICTURES = false
  })

  it('renders its children, under the way back home', async () => {
    await show()

    expect(screen.getByText('content')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Coldwake' }).getAttribute('href')).toBe('/')
    expect(screen.queryByText(/Electronic Arts/)).toBeNull()
  })

  it("says whose the game's pictures are, where it shows them", async () => {
    config.GAME_PICTURES = true
    await show()
    expect(screen.getByText(/belong to Electronic Arts/)).toBeTruthy()
  })
})
