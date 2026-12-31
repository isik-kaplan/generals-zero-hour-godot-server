import { FilterMenu } from '@/components/app/Filters/FilterMenu'

import { freshDom } from '../../support/dom'
import { test } from '@fast-check/vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import fc from 'fast-check'
import { describe, expect, vi } from 'vitest'

const named = (count: number, from = 0) =>
  Array.from({ length: count }, (_, at) => ({ value: `v${from + at}`, label: `Map ${from + at}` }))

function open(props: Partial<React.ComponentProps<typeof FilterMenu>>) {
  freshDom()
  const calls = { onToggle: vi.fn(), onClear: vi.fn() }
  render(<FilterMenu label="Map" anyLabel="Any" chosen={[]} {...calls} {...props} />)
  fireEvent.click(screen.getByRole('button', { name: /^Map:/ }))
  return calls
}

describe('the menu of a filter', () => {
  test.prop([
    fc.integer({ min: 1, max: 14 }),
    fc.array(fc.constantFrom('ArrowDown', 'ArrowUp', 'Home', 'End', 'x'), { maxLength: 8 }),
  ])('is walked through by its keys, round the ends, whatever the list', (count, keys) => {
    open({ options: named(count) })
    const choices = screen.getAllByRole('option')
    choices[0].focus()
    let at = 0
    for (const key of keys) {
      fireEvent.keyDown(document.activeElement!, { key })
      if (key === 'ArrowDown') at = (at + 1) % count
      if (key === 'ArrowUp') at = (at + count - 1) % count
      if (key === 'Home') at = 0
      if (key === 'End') at = count - 1
      expect(document.activeElement).toBe(choices[at])
    }
  })

  test.prop([fc.integer({ min: 9, max: 14 }), fc.constantFrom('Home', 'End', 'ArrowDown')])(
    'leaves Home and End to the search box, and every key while nothing is found',
    (count, key) => {
      open({ options: named(count) })
      const box = screen.getByRole('searchbox')
      box.focus()
      expect(fireEvent.keyDown(box, { key })).toBe(key !== 'ArrowDown')
      box.focus()
      fireEvent.change(box, { target: { value: 'nowhere' } })
      expect(fireEvent.keyDown(box, { key })).toBe(true)
      expect(document.activeElement).toBe(box)
    }
  )

  test.prop([fc.integer({ min: 1, max: 3 }), fc.integer({ min: 1, max: 5 })])(
    'offers what the server finds, page after page, until there is no more',
    async (pages, each) => {
      const search = vi.fn(async (_: string, page: number) => ({
        options: named(each, page * each),
        hasMore: page < pages,
      }))
      open({ search })
      for (let page = 1; page <= pages; page++) {
        await vi.waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(page * each))
        const more = screen.queryByRole('button', { name: 'Show more' })
        expect(more !== null).toBe(page < pages)
        if (more) fireEvent.click(more)
      }
    }
  )
})

test('the menu of a filter watches for its end where the browser can', async () => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
  open({ search: async () => ({ options: named(1), hasMore: true }) })
  await screen.findByRole('option')
  expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
  expect(screen.getByText('Show more')).toBeTruthy()
})
