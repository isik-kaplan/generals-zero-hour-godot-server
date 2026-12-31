import { jumpTo, onJump, onTime, tellTime } from '@/lib/replayJump'

import { expect, it, vi } from 'vitest'

it('tells whoever hears it where to go, until they stop', () => {
  const go = vi.fn()
  const stop = onJump(go)
  jumpTo(90)
  stop()
  jumpTo(120)
  expect(go).toHaveBeenCalledExactlyOnceWith(90)
})

it('tells where the player is, and that it is nowhere', () => {
  const show = vi.fn()
  const stop = onTime(show)
  tellTime(90)
  tellTime()
  stop()
  tellTime(120)
  expect(show.mock.calls).toEqual([[90], [undefined]])
})
