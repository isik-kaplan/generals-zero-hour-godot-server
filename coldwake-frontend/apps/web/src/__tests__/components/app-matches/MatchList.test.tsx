import { MatchList } from '@/components/app-matches/MatchList'

import { sUseTranslation } from '@/i18n'

import { match } from '../../support/matches'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/getSession', () => ({ getLanguage: async () => 'en' }))

describe('MatchList', () => {
  it('lists matches, and says so when there is none, before our own picture', async () => {
    const { t } = await sUseTranslation(['matches'])
    const { container, rerender } = render(<MatchList matches={[match()]} t={t} />)
    expect(screen.getByRole('link', { name: 'Tournament Desert' })).toBeTruthy()
    rerender(<MatchList matches={[]} t={t} />)
    expect(screen.getByText('No match yet.')).toBeTruthy()
    rerender(<MatchList matches={[]} empty="None like that." t={t} />)
    expect(screen.getByText('None like that.')).toBeTruthy()
    expect([...container.querySelectorAll('img')].map((img) => img.getAttribute('src'))).toEqual([
      '/pictures/units/dozer.png',
    ])
  })
})
