import { FilterMenu } from '@/components/app/Filters/FilterMenu'

import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const many = (count: number) => Array.from({ length: count }, (_, at) => ({ value: `${at}`, label: `Map ${at}` }))

function open(props: Partial<React.ComponentProps<typeof FilterMenu>> = {}) {
  const calls = { onToggle: vi.fn(), onClear: vi.fn() }
  render(<FilterMenu label="Map" anyLabel="Any" chosen={[]} {...calls} {...props} />)
  fireEvent.click(screen.getByRole('button', { name: /^Map:/ }))
  return calls
}
const at = () => document.activeElement?.textContent

describe('FilterMenu', () => {
  it.each([
    [8, 0],
    [9, 1],
  ])('of %i choices has %i search fields', (count, fields) => {
    open({ options: many(count) })
    expect(screen.queryAllByRole('searchbox', { name: 'Search Map' })).toHaveLength(fields)
  })

  it('narrows a long list to what is typed, and says when nothing is left', () => {
    open({ options: many(12) })
    const box = screen.getByRole('searchbox')
    fireEvent.change(box, { target: { value: ' mAp 1 ' } })
    expect(screen.getAllByRole('option').map((each) => each.textContent)).toEqual(['Map 1', 'Map 10', 'Map 11'])
    fireEvent.change(box, { target: { value: 'desert' } })
    expect(screen.queryAllByRole('option')).toEqual([])
    expect(screen.getByRole('status').textContent).toBe('Nothing matches.')
  })

  it('is walked through by the arrow keys, round its ends, and by Home and End', () => {
    open({ options: many(3) })
    const list = screen.getByRole('listbox')
    screen.getAllByRole('option')[0].focus()
    for (const [key, name] of [
      ['ArrowDown', 'Map 1'],
      ['End', 'Map 2'],
      ['ArrowDown', 'Map 0'],
      ['ArrowUp', 'Map 2'],
      ['Home', 'Map 0'],
      ['x', 'Map 0'],
    ]) {
      fireEvent.keyDown(document.activeElement ?? list, { key })
      expect(at()).toBe(name)
    }
  })

  it('leaves Home and End to the search field, and enters the list from it', () => {
    open({ options: many(9) })
    const box = screen.getByRole('searchbox')
    box.focus()
    fireEvent.keyDown(box, { key: 'End' })
    expect(document.activeElement).toBe(box)
    fireEvent.keyDown(box, { key: 'ArrowDown' })
    expect(at()).toBe('Map 0')
  })

  it('closes on Escape, and forgets what was typed', async () => {
    open({ options: many(9) })
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '3' } })
    fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: /^Map:/ }))
    expect(screen.getAllByRole('option')).toHaveLength(9)
  })

  it('names all it holds in a tooltip, and is cleared from its field and from its list', () => {
    const { onClear } = open({ options: many(3), chosen: many(2), several: true })
    expect(screen.getByRole('button', { name: 'Map: Map 0 +1' }).title).toBe('Map 0, Map 1')
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(onClear).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('listbox')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Remove Map' }))
    expect(onClear).toHaveBeenCalledTimes(2)
  })

  it('asks the server what to offer, a page at a time', async () => {
    const search = vi.fn(async (term: string, page: number) => ({
      options: [{ value: `${term}${page}`, label: `${term || 'all'} ${page}` }],
      hasMore: page < 2,
    }))
    const { onToggle } = open({ search })
    expect(screen.getByRole('status').textContent).toBe('Searching...')
    await screen.findByRole('option', { name: 'all 1' })
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }))
    await screen.findByRole('option', { name: 'all 2' })
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'fal' } })
    fireEvent.click(await screen.findByRole('option', { name: 'fal 1' }))
    expect(onToggle).toHaveBeenCalledExactlyOnceWith({ value: 'fal1', label: 'fal 1' })
  })

  it('watches for the end of the list where the browser can', async () => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        disconnect() {}
      }
    )
    open({ search: async () => ({ options: many(1), hasMore: true }) })
    await screen.findByRole('option')
    expect(screen.getByText('Show more').tagName).toBe('LI')
    vi.unstubAllGlobals()
  })
})
