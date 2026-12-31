import { MomentLegend, MomentRows } from '@/components/app-matches/Moments'

import type { Moment } from '@/lib/moments'
import { choosePlayer } from '@/lib/playerChoices'

import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const SEATS = [
  { seat: 0, name: 'Ann', color: 'rgb(1, 2, 3)' },
  { seat: 1, name: 'Ben', color: 'rgb(4, 5, 6)' },
]
const MOMENTS: Moment[] = [
  { kind: 'superweapon', seat: 0, at: 60 },
  { kind: 'hunt', seat: 0, at: 100, of: 1, count: 3, until: 130, last: true },
  { kind: 'hunt', seat: 0, at: 200, of: 9, count: 1, until: 200, last: true },
  { kind: 'defeat', seat: 1, at: 300 },
]
const names = { side: 'left', className: 'w-20' } as const
const rows = (more = {}) => render(<MomentRows moments={MOMENTS} seats={SEATS} names={names} {...more} />)
const marks = () => screen.queryAllByRole('button').map((mark) => mark.getAttribute('aria-label'))

describe('MomentRows', () => {
  beforeEach(() => choosePlayer({ hidden: [] }))

  it('says who, what and when of every mark', () => {
    rows()
    expect(marks()).toEqual([
      'Ann finished a first superweapon at 1:00',
      'Ann hunted 3 builders of Ben, 1:40 to 2:10. Ben had none left',
      'Ann destroyed a builder of Deleted account at 3:20. Deleted account had none left',
      'Ben was defeated at 5:00',
    ])
  })

  it('tells it where one points or where the keyboard is, until it leaves', () => {
    const { container } = rows()
    const told = () => container.querySelector('p')?.textContent
    const mark = screen.getByRole('button', { name: /^Ben was/ })
    for (const [come, go] of [
      [fireEvent.pointerEnter, fireEvent.pointerLeave],
      [fireEvent.focus, fireEvent.blur],
    ]) {
      come(mark)
      expect(told()).toBe('Ben was defeated at 5:00')
      go(mark)
      expect(told()).toBeUndefined()
    }
  })

  it('gives each player a row in their colour, and none to whom nothing is left to mark', () => {
    choosePlayer({ hidden: ['defeat'] })
    const { container } = rows()
    expect([...container.querySelectorAll('[title]')].map((name) => name.textContent)).toEqual(['Ann'])
    expect(screen.getAllByRole('button')[0].style.borderColor).toBe('rgb(1, 2, 3)')
  })

  it('goes where a mark says, or nowhere without a way to', () => {
    const onPick = vi.fn()
    const { unmount } = rows({ onPick, reach: 100 })
    fireEvent.click(screen.getByRole('button', { name: /^Ben was/ }))
    expect(onPick).toHaveBeenCalledExactlyOnceWith(MOMENTS[3])
    unmount()
    rows()
    const mark = screen.getByRole('button', { name: /^Ben was/ })
    fireEvent.click(mark)
    expect(mark.getAttribute('aria-disabled')).toBe('true')
  })
})

describe('MomentLegend', () => {
  beforeEach(() => choosePlayer({ hidden: [] }))

  it('names the kinds there are, and switches each off and on for the rows', () => {
    render(<MomentLegend moments={MOMENTS} />)
    rows()
    const kinds = screen.getAllByRole('button', { pressed: true })
    expect(kinds.map((kind) => kind.textContent)).toEqual(['Builder hunt', 'First superweapon', 'Defeat'])

    fireEvent.click(kinds[0])
    expect(screen.queryByRole('button', { name: /^Ann hunted/ })).toBeNull()
    fireEvent.click(kinds[1])
    expect(kinds.map((kind) => kind.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true'])
    fireEvent.click(kinds[0])
    expect(screen.getByRole('button', { name: /^Ann hunted/ })).toBeTruthy()
  })

  it('is not there without anything to mark', () => {
    const { container } = render(<MomentLegend moments={[]} />)
    expect(container.textContent).toBe('')
  })
})
