import { SelectFilter } from '@/components/app/Filters/SelectFilter'

import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const show = vi.fn()
let held = ''
vi.mock('@/components/app/Filters/useFilterParams', () => ({ useFilterParams: () => ({ held: () => held, show }) }))

const OPTIONS = [
  { value: 'insert', label: 'Created' },
  { value: 'update', label: 'Updated' },
]

function open(at = '') {
  held = at
  render(<SelectFilter name="action" label="Change" anyLabel="All changes" options={OPTIONS} />)
  fireEvent.click(screen.getByRole('button', { name: /^Change:/ }))
}

describe('SelectFilter', () => {
  beforeEach(() => show.mockClear())

  it.each([
    ['', 'Change: All changes', []],
    ['update', 'Change: Updated', ['Updated']],
    ['gone', 'Change: All changes', []],
  ])('holding %j reads %s, and marks it in the list', (at, name, marked) => {
    open(at)

    expect(screen.getByRole('button', { name })).toBeTruthy()
    expect(screen.getAllByRole('option').map((each) => each.textContent)).toEqual(['Created', 'Updated'])
    expect(screen.queryAllByRole('option', { selected: true }).map((each) => each.textContent)).toEqual(marked)
  })

  it('writes what is picked for its own parameter and closes, and takes off what is picked again', () => {
    open()
    fireEvent.click(screen.getByRole('option', { name: 'Created' }))
    expect(show).toHaveBeenCalledExactlyOnceWith('action', 'insert')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it.each([
    ['option', 'Updated'],
    ['button', 'Clear'],
    ['button', 'Remove Change'],
  ])('is taken off by its %s %s', (role, name) => {
    open('update')
    fireEvent.click(screen.getByRole(role, { name, hidden: true }))
    expect(show).toHaveBeenCalledExactlyOnceWith('action', '')
  })
})
