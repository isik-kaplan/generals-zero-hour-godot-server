import { MatchList } from '@/components/app-matches/MatchList'

import { sUseTranslation } from '@/i18n'

import { match } from '../../support/matches'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/getSession', () => ({ getLanguage: async () => 'en' }))
const gamePicture = vi.hoisted(() => vi.fn())
vi.mock('@/lib/gamePictures', () => ({ gamePicture }))

describe('MatchList', () => {
  beforeEach(() => gamePicture.mockReset())

  it('lists matches, and says so when there is none, before our own picture', async () => {
    const { t } = await sUseTranslation(['matches'])
    const { container, rerender } = render(<MatchList matches={[match()]} t={t} />)
    expect(screen.getByRole('link', { name: 'Tournament Desert' })).toBeTruthy()
    rerender(<MatchList matches={[]} t={t} />)
    expect(screen.getByText('No match yet.')).toBeTruthy()
    rerender(<MatchList matches={[]} empty="None like that." t={t} />)
    expect(screen.getByText('None like that.')).toBeTruthy()
    expect([...container.querySelectorAll('img')].map((img) => img.getAttribute('src'))).toEqual([
      '/pictures/empty.webp',
    ])
  })

  it("says it before the game's own, where this site has it", async () => {
    gamePicture.mockImplementation((name: string) => `/there/${name}`)
    const { t } = await sUseTranslation(['matches'])
    const { container } = render(<MatchList matches={[]} t={t} />)
    expect(screen.getByText('No match yet.')).toBeTruthy()
    expect([...container.querySelectorAll('img')].map((img) => img.getAttribute('src'))).toEqual([
      '/there/scenes/soldier',
    ])
  })
})
