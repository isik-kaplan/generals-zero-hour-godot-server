import { serverConfig } from '@/config/server'

import { existsSync } from 'node:fs'
import { join } from 'node:path'

const FOLDER = join(process.cwd(), 'public', 'game-pictures')

/** The address of a picture of the game itself, where this site has a folder of them and one of that name in it. They
 *  are not ours: never in the project, and off unless the site turns them on. */
export function gamePicture(name: string): string | undefined {
  if (!serverConfig().GAME_PICTURES || !/^[\w ()'!-]+(\/[\w ()'!-]+)?$/.test(name)) return undefined
  return existsSync(join(FOLDER, `${name}.webp`)) ? `/game-pictures/${encodeURI(name)}.webp` : undefined
}
