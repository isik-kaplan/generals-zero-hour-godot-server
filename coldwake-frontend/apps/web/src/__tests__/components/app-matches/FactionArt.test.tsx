import { FactionArt } from '@/components/app-matches/FactionArt'

import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

const gamePicture = vi.hoisted(() => vi.fn())
vi.mock('@/lib/gamePictures', () => ({ gamePicture }))

const shown = (faction: string) =>
  render(<FactionArt faction={faction} />)
    .container.querySelector('img')
    ?.getAttribute('src')

it("shows the general, or the side's emblem, or our own sign of it", () => {
  gamePicture.mockImplementation((name: string) => (name === 'generals/GLAToxinGeneral' ? '/toxin.webp' : undefined))
  expect(shown('GLAToxinGeneral')).toBe('/toxin.webp')
  expect(shown('ChinaTankGeneral')).toBe('/pictures/side-china.webp')
  gamePicture.mockImplementation((name: string) => (name === 'emblems/usa' ? '/usa.webp' : undefined))
  expect(shown('America')).toBe('/usa.webp')
  expect(shown('Boss')).toBeUndefined()
})
