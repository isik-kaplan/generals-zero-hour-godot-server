import AuthLayout from '@/app/auth/layout'

import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/getSession', () => ({ getLanguage: async () => 'en' }))

const show = () => render(AuthLayout({ children: <p>content</p> }))

describe('AuthLayout', () => {
  it('renders its children, under the way back home', () => {
    show()

    expect(screen.getByText('content')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Coldwake' }).getAttribute('href')).toBe('/')
  })
})
