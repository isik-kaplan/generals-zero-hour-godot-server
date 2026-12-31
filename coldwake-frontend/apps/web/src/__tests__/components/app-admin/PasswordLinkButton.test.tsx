import { PasswordLinkButton } from '@/components/app-admin/PasswordLinkButton'

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))

const URL_MADE = 'https://test-project.test/auth/password-reset/3-key'
const BOB = { id: '0193d0c0-0000-7000-8000-000000000002', name: 'Bob' }

function answering(status: number, headers: Record<string, string> = {}) {
  const sent = vi.fn<typeof fetch>(
    async () =>
      new Response(JSON.stringify({ url: URL_MADE }), {
        status,
        headers: { 'Content-Type': 'application/json', ...headers },
      })
  )
  globalThis.fetch = sent
  return sent
}

async function confirm() {
  await userEvent.click(screen.getByRole('button', { name: 'New password' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Make link' }))
}

describe('PasswordLinkButton', () => {
  const originalFetch = globalThis.fetch
  const originalLocation = window.location

  beforeEach(() => {
    vi.clearAllMocks()
    document.cookie = 'csrftoken=token'
    Object.defineProperty(window, 'location', {
      value: { href: '', origin: originalLocation.origin, pathname: '/people/u2', search: '' },
      writable: true,
    })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    Object.defineProperty(window, 'location', { value: originalLocation, writable: true })
  })

  it('makes that person a link after asking, and shows it once', async () => {
    const sent = answering(200)
    render(<PasswordLinkButton person={BOB} />)

    await confirm()

    await waitFor(() => expect(screen.getByText('Link for Bob')).toBeTruthy())
    const urls = sent.mock.calls.map(([asked]) => (asked instanceof Request ? asked.url : String(asked)))
    expect(urls.some((url) => url.endsWith(`/v0/users/${BOB.id}/password-link/`))).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: 'Show' }))
    expect(screen.getByText(URL_MADE)).toBeTruthy()
    // The page is not read again, which would take the link away.
    expect(refresh).not.toHaveBeenCalled()

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByText(URL_MADE)).toBeNull())
  })

  it('says so when no link could be made', async () => {
    answering(500)
    render(<PasswordLinkButton person={BOB} />)

    await confirm()

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't make the link - try again."))
  })
})
