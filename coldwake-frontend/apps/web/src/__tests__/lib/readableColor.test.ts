import { contrast, readableColor } from '@/lib/readableColor'

import { expect, it } from 'vitest'

// The colours a player can have in the game.
const PLAYERS = ['#dde20d', '#ff0000', '#4368fe', '#3ed12e', '#ffa019', '#32d7e6', '#9718b1', '#ff96ff', '#000000']

it('counts how far two colours are apart as WCAG does', () => {
  expect(contrast('#ffffff', '#000000')).toBe(21)
  expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
})

it.each(['#fdfdfb', '#14191f'])('makes a line of every player visible on %s', (background) => {
  for (const color of PLAYERS) expect(contrast(readableColor(color, background), background)).toBeGreaterThanOrEqual(3)
})

it('leaves one that can be seen as it is, and changes another no more than it takes', () => {
  expect(readableColor('#ff0000', '#ffffff')).toBe('#ff0000')
  expect(readableColor('#dde20d', '#14191f')).toBe('#dde20d')
  expect(contrast(readableColor('#dde20d', '#ffffff'), '#ffffff')).toBeLessThan(3.5)
})
