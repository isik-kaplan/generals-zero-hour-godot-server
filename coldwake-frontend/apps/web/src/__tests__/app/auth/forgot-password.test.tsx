import ForgotPasswordPage from '@/app/auth/forgot-password/page'

import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  notFound: () => {
    throw new Error('not found')
  },
}))
const passwords = vi.hoisted(() => ({ signIn: true }))
vi.mock('@/lib/passwords', () => ({ passwordsSignIn: () => passwords.signIn }))
const mail = vi.hoisted(() => ({ sent: true }))
vi.mock('@/lib/signupOpen', () => ({ sendsMail: async () => mail.sent }))
vi.mock('@/lib/getSession', () => ({ getLanguage: async () => 'en' }))

describe('ForgotPasswordPage', () => {
  it('renders the title, description and form', async () => {
    render(await ForgotPasswordPage())

    expect(screen.getByText('Forgot your password?')).toBeTruthy()
    expect(screen.getByText("We'll email you a link to reset it.")).toBeTruthy()
    expect(screen.getByLabelText('Email')).toBeTruthy()
  })

  it('says there is no link to be had while the site cannot send mail', async () => {
    mail.sent = false
    render(await ForgotPasswordPage())

    expect(screen.getByText(/can't send email yet/)).toBeTruthy()
    expect(screen.queryByLabelText('Email')).toBeNull()

    mail.sent = true
  })

  it('is not found when nobody signs in with a password', async () => {
    passwords.signIn = false

    await expect(ForgotPasswordPage()).rejects.toThrow('not found')

    passwords.signIn = true
  })
})
