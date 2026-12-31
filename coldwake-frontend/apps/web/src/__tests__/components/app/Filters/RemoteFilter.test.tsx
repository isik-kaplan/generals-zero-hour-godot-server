import { REMOTE_SOURCES, RemoteFilter } from '@/components/app/Filters/RemoteFilter'
import { LISTING_PAGE_SIZE } from '@/components/app/Filters/filterSpec'

import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const show = vi.fn()
let held = ''
vi.mock('@/components/app/Filters/useFilterParams', () => ({ useFilterParams: () => ({ held: () => held, show }) }))

const page = (results: object[], totalPages = 1) =>
  new Response(JSON.stringify({ count: results.length, total_pages: totalPages, results }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })

describe('REMOTE_SOURCES', () => {
  const originalFetch = globalThis.fetch
  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('searches people by what was typed, naming each as the app does', async () => {
    const fetchMock = vi.fn(async (_request: RequestInfo | URL) =>
      page([{ id: 'u1', email: 'ada@example.test', first_name: 'Ada', last_name: 'L' }], 2)
    )
    globalThis.fetch = fetchMock

    const found = await REMOTE_SOURCES.people('ada', 1)

    const url = new URL((fetchMock.mock.calls[0][0] as Request).url)
    expect([url.pathname, url.searchParams.get('search'), url.searchParams.get('page')]).toEqual([
      '/v0/users/',
      'ada',
      '1',
    ])
    expect(found).toEqual({ options: [{ value: 'u1', label: 'Ada L' }], hasMore: true })
  })

  it('searches groups by name, and sends no search while nothing is typed', async () => {
    const fetchMock = vi.fn(async (_request: RequestInfo | URL) => page([{ id: 'g1', name: 'ops' }]))
    globalThis.fetch = fetchMock

    const found = await REMOTE_SOURCES.groups('', 1)

    const url = new URL((fetchMock.mock.calls[0][0] as Request).url)
    expect([url.pathname, url.searchParams.has('search'), url.search]).toEqual([
      '/v0/groups/',
      false,
      `?page=1&page_size=${LISTING_PAGE_SIZE}`,
    ])
    expect(found).toEqual({ options: [{ value: 'g1', label: 'ops' }], hasMore: false })
  })

  it.each([
    ['pre', '?search=pre&page=2&'],
    ['', '?page=2&'],
  ])('searches labels by %j, a page at a time', async (term, query) => {
    const fetchMock = vi.fn(async (_request: RequestInfo | URL) => page([{ id: 'l1', slug: 'press', name: 'Press' }]))
    globalThis.fetch = fetchMock

    const found = await REMOTE_SOURCES.labels(term, 2)

    const url = new URL((fetchMock.mock.calls[0][0] as Request).url)
    expect([url.pathname, url.search]).toEqual(['/v0/labels/', `${query}page_size=${LISTING_PAGE_SIZE}`])
    expect(found).toEqual({ options: [{ value: 'l1', label: 'Press' }], hasMore: false })
  })
})

describe('RemoteFilter', () => {
  beforeEach(() => {
    show.mockClear()
    held = ''
  })

  it('reads as the picked row by name, and writes a pick for its own parameter', async () => {
    held = 'u1'
    globalThis.fetch = vi.fn(async () => page([{ id: 'u2', email: 'bob@example.test' }]))
    render(<RemoteFilter name="user" label="Owner" anyLabel="Anyone" source="people" valueLabel="Ada" />)

    fireEvent.click(screen.getByRole('button', { name: 'Owner: Ada' }))
    fireEvent.click(await screen.findByRole('option', { name: 'bob@example.test' }))

    expect(show).toHaveBeenCalledExactlyOnceWith('user', 'u2')
  })

  it('without a name for it reads as what it holds, and is taken off by picking it again', async () => {
    held = 'u2'
    globalThis.fetch = vi.fn(async () => page([{ id: 'u2', email: 'bob@example.test' }]))
    render(<RemoteFilter name="user" label="Owner" anyLabel="Anyone" source="people" />)

    fireEvent.click(screen.getByRole('button', { name: 'Owner: u2' }))
    fireEvent.click(await screen.findByRole('option', { name: 'bob@example.test', selected: true }))

    expect(show).toHaveBeenCalledExactlyOnceWith('user', '')
  })

  it('is cleared', () => {
    held = 'u1'
    render(<RemoteFilter name="user" label="Owner" anyLabel="Anyone" source="people" />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove Owner' }))
    expect(show).toHaveBeenCalledExactlyOnceWith('user', '')
  })
})
