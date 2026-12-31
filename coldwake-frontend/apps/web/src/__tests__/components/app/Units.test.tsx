import { Units } from '@/components/app/Units'
import { SPRITES } from '@/components/app/sprites'

import { render } from '@testing-library/react'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

it('shows each unit in its own size, and turned round where asked', () => {
  const { container } = render(<Units units={['tank_battle', '<dozer']} scale={3} className="extra" />)
  const [tank, dozer] = container.querySelectorAll('img')
  expect(container.firstElementChild!.getAttribute('aria-hidden')).toBe('true')
  expect(container.firstElementChild!.className).toContain('extra')
  expect(tank.getAttribute('src')).toBe('/pictures/units/tank_battle.png')
  expect(tank.width).toBe(SPRITES.tank_battle[0] * 3)
  expect(tank.height).toBe(SPRITES.tank_battle[1] * 3)
  expect(tank.className).not.toContain('-scale-x-100')
  expect(dozer.getAttribute('src')).toBe('/pictures/units/dozer.png')
  expect(dozer.className).toContain('-scale-x-100')
})

it('has a picture for every unit', () => {
  for (const unit of Object.keys(SPRITES))
    expect(existsSync(join(process.cwd(), 'public/pictures/units', `${unit}.png`)), unit).toBe(true)
})
