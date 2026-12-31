import { SceneArt } from '@/components/app/SceneArt'

import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

const gamePicture = vi.hoisted(() => vi.fn())
vi.mock('@/lib/gamePictures', () => ({ gamePicture }))

it('shows the first picture of the game there is, or our own pixel art, never both', () => {
  const show = () => render(<SceneArt pictures={['scenes/usa', 'battle']} at="10% 20%" pixels="matches" />).container
  const own = (container: HTMLElement) => container.querySelector('[style*="/pictures/matches"]')

  gamePicture.mockImplementation((name: string) => (name === 'battle' ? '/battle.webp' : undefined))
  const theirs = show()
  expect(theirs.querySelector('img')!.getAttribute('src')).toBe('/battle.webp')
  expect(theirs.querySelector('img')!.style.objectPosition).toBe('10% 20%')
  expect(own(theirs)).toBeNull()

  gamePicture.mockReturnValue(undefined)
  const ours = show()
  expect(ours.querySelector('img')).toBeNull()
  expect(own(ours)).toBeTruthy()
})
