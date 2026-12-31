import { ResourceFilters } from '@/components/app/Filters/ResourceFilters'
import { filtersFor } from '@/components/app/Filters/filterSpec'

import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const push = vi.fn()
let search = ''
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  usePathname: () => '/people',
  useSearchParams: () => new URLSearchParams(search),
}))

type Query = {
  search?: string
  staff?: boolean
  role?: string
  language?: string
  owner?: string
  tags?: string[]
  tags_match?: 'any' | 'all'
  tagged?: boolean
  groups?: string[]
  groups_match?: 'any' | 'all'
  from?: string
  ordering?: string
}
const declare = filtersFor<Query>()
const FIRST = [
  declare.search({ name: 'search', label: 'Search', placeholder: '' }),
  declare.boolean({ name: 'staff', label: 'Staff', anyLabel: 'Any', yes: 'Staff', no: 'Not staff' }),
  declare.one({ name: 'role', label: 'Role', anyLabel: 'Any', options: [{ value: 'a', label: 'Author' }] }),
]
const language = declare.one({
  name: 'language',
  label: 'Language',
  anyLabel: 'Any',
  options: [
    { value: 'en', label: 'English' },
    { value: 'de', label: 'Deutsch' },
  ],
})
const from = declare.date({ name: 'from', label: 'Joined from' })
const ordering = declare.ordering({ name: 'ordering', fields: ['name'] })
const owner = (valueLabel?: string) =>
  declare.remote({ name: 'owner', label: 'Owner', anyLabel: 'Anyone', source: 'people', valueLabel })
const tags = declare.many({
  name: 'tags',
  match: 'tags_match',
  presence: 'tagged',
  label: 'Tags',
  anyLabel: 'Everyone',
  words: { none: 'Without a tag', some: 'With any tag' },
  options: [
    { value: 'x', label: 'X' },
    { value: 'y', label: 'Y' },
  ],
})
const groups = declare.many({
  name: 'groups',
  match: 'groups_match',
  label: 'Groups',
  anyLabel: 'Everyone',
  options: [{ value: 'g', label: 'Writers' }],
})
const SPECS = [...FIRST, language, from, owner(), tags, groups, ordering]

function show(at = '', specs = SPECS, also?: string[]) {
  search = at
  return render(
    <ResourceFilters specs={specs} also={also}>
      <button type="button">Extra</button>
    </ResourceFilters>
  )
}
/** What the row's own controls read as, after the three always in it. */
const unfolded = () =>
  screen
    .queryAllByRole('button', { name: /^(Language|Owner|Tags|Groups): / })
    .map((each) => each.textContent)
    .concat(screen.queryAllByLabelText('Joined from').map((each) => `Joined from ${(each as HTMLInputElement).value}`))

describe('a listing with many filters', () => {
  beforeEach(() => push.mockClear())

  it('folds all but the first three away, and unfolds them in the same row', () => {
    const { container } = show()

    expect(screen.getByLabelText('Search')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Role: Any' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Extra' })).toBeTruthy()
    expect(unfolded()).toEqual([])
    const more = screen.getByRole('button', { name: 'More filters' })
    expect(more.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull()

    fireEvent.click(more)

    expect(screen.getByRole('button', { name: 'Fewer filters' }).getAttribute('aria-expanded')).toBe('true')
    expect(unfolded()).toHaveLength(5)
    expect(container.children).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Fewer filters' }))
    expect(unfolded()).toEqual([])
  })

  it.each([
    [5, 0],
    [6, 1],
  ])('with %i filters beside the sorting has %i buttons to unfold more', (many, buttons) => {
    show('', [...[...FIRST, language, from, tags].slice(0, many), ordering])

    expect(screen.queryAllByRole('button', { name: 'More filters' })).toHaveLength(buttons)
  })

  it.each([
    ['language=en', ['Language: English']],
    ['language=xx&from=2026-02-30&tagged=perhaps&groups=gone', []],
    ['from=2026-12-01', ['Joined from 2026-12-01']],
    ['owner=u1', ['Owner: u1']],
    ['tags=y&tags=x', ['Tags: X +1']],
    ['tagged=true', ['Tags: With any tag']],
    ['groups=g', ['Groups: Writers']],
    // Those always in sight say so themselves.
    ['staff=true&search=ada&role=a', []],
  ])('shows what is folded away and narrows it: %s', (at, told) => {
    show(at)

    expect(unfolded()).toEqual(told)
  })

  it('takes one off with every parameter it owns, and leaves the rest', () => {
    show('search=ada&tags=x&tags=y&tags_match=all&language=en&undefined=kept&page=3')

    fireEvent.click(screen.getByRole('button', { name: 'Remove Tags' }))

    expect(push).toHaveBeenCalledExactlyOnceWith('/people?search=ada&language=en&undefined=kept')
  })

  it('resets them all at once, those of its own children too', () => {
    show('staff=true&tagged=true&language=en&extra=1&other=kept', SPECS, ['extra'])

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))

    expect(push).toHaveBeenCalledExactlyOnceWith('/people?other=kept')
  })

  it.each([
    ['extra=1', 1],
    ['other=1', 0],
  ])('has something to reset with %s: %i', (at, buttons) => {
    show(at, FIRST, ['extra'])

    expect(screen.queryAllByRole('button', { name: 'Reset' })).toHaveLength(buttons)
  })
})
