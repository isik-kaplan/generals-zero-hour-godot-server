import { ResourceFilters } from '@/components/app/Filters/ResourceFilters'
import { filtersFor } from '@/components/app/Filters/filterSpec'

import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/components/app/Filters/useFilterParams', () => ({
  useFilterParams: () => ({ held: () => '', heldAll: () => [], show: vi.fn(), showAll: vi.fn() }),
}))

type Query = {
  action?: 'insert' | 'update'
  actor?: string
  search?: string
  owner?: string
  tags?: string[]
  tags_match?: 'any' | 'all'
  from?: string
  ordering?: string
  used?: boolean
}

describe('ResourceFilters', () => {
  it('renders one control per declared filter, in a filter row, beside any extra controls', () => {
    const on = filtersFor<Query>().one
    const specs = [
      on({ name: 'action', label: 'Change', anyLabel: 'All', options: [{ value: 'update', label: 'Updated' }] }),
      on({ name: 'actor', label: 'By', anyLabel: 'Anyone', options: [{ value: 'me', label: 'Me' }] }),
    ]

    const { container } = render(
      <ResourceFilters specs={specs}>
        <button type="button">Extra</button>
      </ResourceFilters>
    )

    expect(screen.getByRole('button', { name: 'Change: All' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'By: Anyone' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Extra' })).toBeTruthy()
    expect(container.firstElementChild?.className).toContain('flex-wrap')
  })

  it('renders a menu for a filter on several values', () => {
    const tags = filtersFor<Query>().many({
      name: 'tags',
      match: 'tags_match',
      label: 'Tags',
      anyLabel: 'All rows',
      options: [{ value: 'a', label: 'A' }],
    })

    render(<ResourceFilters specs={[tags]} />)

    expect(screen.getByRole('button', { name: 'Tags: All rows' })).toBeTruthy()
  })

  it('renders a box for a search and a picker for a row or a day, and nothing for the sorting', () => {
    const declare = filtersFor<Query>()
    const specs = [
      declare.search({ name: 'search', label: 'Search', placeholder: 'Name' }),
      declare.remote({ name: 'owner', label: 'Owner', anyLabel: 'Anyone', source: 'people', valueLabel: 'Ada' }),
      declare.date({ name: 'from', label: 'From' }),
      declare.boolean({ name: 'used', label: 'Used', anyLabel: 'Either', yes: 'In use', no: 'Unused' }),
      declare.ordering({ name: 'ordering', fields: ['name'] }),
    ]

    const { container } = render(<ResourceFilters specs={specs} />)

    expect((screen.getByLabelText('Search') as HTMLInputElement).type).toBe('search')
    expect((screen.getByLabelText('From') as HTMLInputElement).type).toBe('date')
    expect(screen.getByRole('button', { name: 'Owner: Anyone' })).toBeTruthy()
    expect(container.firstElementChild?.children).toHaveLength(4)
    fireEvent.click(screen.getByRole('button', { name: 'Used: Either' }))
    expect(screen.getAllByRole('option').map((each) => each.textContent)).toEqual(['In use', 'Unused'])
  })
})
