// @vitest-environment node
import { gamePicture } from '@/lib/gamePictures'

import { join } from 'node:path'
import { beforeEach, expect, it, vi } from 'vitest'

const config = vi.hoisted(() => ({ GAME_PICTURES: true }))
vi.mock('@/config/server', () => ({ serverConfig: () => config }))
const existsSync = vi.hoisted(() => vi.fn((_path: string) => true))
vi.mock('node:fs', async (real) => ({ ...(await real<object>()), existsSync }))

beforeEach(() => {
  config.GAME_PICTURES = true
  existsSync.mockClear().mockReturnValue(true)
})

it('has an address for one that is in the folder', () => {
  expect(gamePicture('maps/lone eagle')).toBe('/game-pictures/maps/lone%20eagle.webp')
  expect(existsSync).toHaveBeenCalledWith(join(process.cwd(), 'public/game-pictures/maps/lone eagle.webp'))
  existsSync.mockReturnValue(false)
  expect(gamePicture('maps/lone eagle')).toBeUndefined()
})

it('has none while the site shows no pictures of the game', () => {
  config.GAME_PICTURES = false
  expect(gamePicture('battle')).toBeUndefined()
})

// A map's name is whatever a player called it.
it.each(['../secrets', 'maps/../../secrets', 'maps/a/b', '/etc/passwd', 'maps/%2e%2e', 'a.b', ''])(
  'looks nowhere else for %j',
  (name) => {
    expect(gamePicture(name)).toBeUndefined()
    expect(existsSync).not.toHaveBeenCalled()
  }
)
