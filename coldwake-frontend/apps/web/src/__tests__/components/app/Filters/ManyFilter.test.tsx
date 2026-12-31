import { ManyFilter } from '@/components/app/Filters/ManyFilter'

import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const push = vi.fn()
let search = ''
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  usePathname: () => '/people',
  useSearchParams: () => new URLSearchParams(search),
}))

const OPTIONS = [
  { value: 'test', label: 'Possible test account' },
  { value: 'partner', label: 'Partner' },
  { value: 'press', label: 'Press' },
]
const WORDS = { none: 'Without a label', some: 'With any label' }

function open(at = '', props: Partial<React.ComponentProps<typeof ManyFilter>> = {}) {
  search = at
  const all = { name: 'labels', match: 'labels_match', presence: 'labelled', label: 'Labels', anyLabel: 'Everyone' }
  const view = render(<ManyFilter {...all} words={WORDS} options={OPTIONS} {...props} />)
  fireEvent.click(screen.getByRole('button', { name: /^Labels:/ }))
  return view
}

const marked = () => screen.queryAllByRole('option', { selected: true }).map((each) => each.textContent)
const press = (name: string) => fireEvent.click(screen.getByRole('option', { name }))

describe('ManyFilter', () => {
  beforeEach(() => push.mockClear())

  it.each([
    ['', 'Everyone', []],
    ['labelled=false', 'Without a label', ['Without a label']],
    ['labelled=true', 'With any label', ['With any label']],
    ['labels=press&labels=test', 'Possible test account +1', ['Possible test account', 'Press']],
    // Values win over whether there is one, and an unknown value is none.
    ['labels=press&labelled=false', 'Press', ['Press']],
    ['labels=gone', 'Everyone', []],
    ['labelled=perhaps', 'Everyone', []],
  ])('holding %j reads %s, and marks what it holds', (at, summary, held) => {
    open(at)

    expect(screen.getByRole('button', { name: `Labels: ${summary}` })).toBeTruthy()
    expect(marked()).toEqual(held)
    expect(screen.getAllByRole('option')).toHaveLength(5)
  })

  it.each([
    ['Without a label', '/people?search=ada&labelled=false'],
    ['With any label', '/people?search=ada&labelled=true'],
  ])('puts %s in the address, in place of the values', (name, address) => {
    open('search=ada&labels=test&labels=press&labels_match=all&page=3')
    press(name)
    expect(push).toHaveBeenCalledExactlyOnceWith(address)
  })

  it('takes off having none when it is pressed again', () => {
    open('labelled=false')
    press('Without a label')
    expect(push).toHaveBeenCalledExactlyOnceWith('/people?')
  })

  it('clears every parameter it owns', () => {
    open('search=ada&labels=test&labels=press&labels_match=all')
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(push).toHaveBeenCalledExactlyOnceWith('/people?search=ada')
  })

  it('stays open for more, in the order of the list', () => {
    open('labels=press&labelled=true')
    press('Possible test account')
    expect(push).toHaveBeenCalledExactlyOnceWith('/people?labels=test&labels=press')
    expect(screen.getByRole('listbox', { name: 'Labels' }).getAttribute('aria-multiselectable')).toBe('true')
  })

  it('asks whether all of them only once there are two, and only where the endpoint knows', () => {
    const { unmount } = open('labels=test&labels_match=all')
    expect(screen.queryByRole('checkbox')).toBeNull()
    press('Press')
    expect(push).toHaveBeenLastCalledWith('/people?labels=test&labels=press')
    unmount()

    open('labels=test&labels=press', { match: undefined, presence: undefined })
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.getAllByRole('option')).toHaveLength(3)
    press('Partner')
    expect(push).toHaveBeenLastCalledWith('/people?labels=test&labels=partner&labels=press')
  })

  it('switches between any and all, keeping the values', () => {
    const { unmount } = open('labels=test&labels=press')
    fireEvent.click(screen.getByRole('checkbox', { name: 'All of them', checked: false }))
    expect(push).toHaveBeenLastCalledWith('/people?labels=test&labels=press&labels_match=all')
    unmount()

    open('labels=test&labels=press&labels_match=all')
    fireEvent.click(screen.getByRole('checkbox', { name: 'All of them', checked: true }))
    expect(push).toHaveBeenLastCalledWith('/people?labels=test&labels=press')
  })

  it('keeps asking for all while two are left, and stops at one', () => {
    const { unmount } = open('labels=test&labels=partner&labels=press&labels_match=all')
    press('Partner')
    expect(push).toHaveBeenLastCalledWith('/people?labels=test&labels=press&labels_match=all')
    unmount()

    open('labels=test&labels=press&labels_match=all')
    press('Press')
    expect(push).toHaveBeenLastCalledWith('/people?labels=test')
  })
})
