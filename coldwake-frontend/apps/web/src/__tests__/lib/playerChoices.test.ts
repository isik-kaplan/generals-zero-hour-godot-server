import { choosePlayer, usePlayerChoices } from '@/lib/playerChoices'
import { chooseToKeep } from '@/lib/storageChoices'

import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const FIRST = { music: 0.6, musicOn: false, effects: 1, effectsOn: true, hidden: [] }
const choices = () => renderHook(usePlayerChoices).result
const keep = (text: string) => window.localStorage.setItem('replay-player', text)

describe('usePlayerChoices', () => {
  beforeEach(() => {
    choosePlayer(FIRST as Parameters<typeof choosePlayer>[0])
    window.localStorage.clear()
  })
  afterEach(() => vi.restoreAllMocks())

  it('follows what is chosen, here and in another tab, and keeps it', () => {
    const now = choices()
    expect(now.current).toEqual(FIRST)
    act(() => choosePlayer({ music: 0.2, hidden: ['hunt'] }))
    expect(now.current).toEqual({ ...FIRST, music: 0.2, hidden: ['hunt'] })
    expect(JSON.parse(window.localStorage.getItem('replay-player')!)).toEqual(now.current)

    keep(JSON.stringify({ effectsOn: false }))
    act(() => void window.dispatchEvent(new Event('storage')))
    expect(now.current).toEqual({ ...FIRST, effectsOn: false })
  })

  it.each([
    ['no JSON', '{', FIRST],
    ['nothing', 'null', FIRST],
    ['other kinds of values', '{"music":"1","musicOn":1,"effects":null,"hidden":"hunt"}', FIRST],
    [
      'values out of bounds',
      '{"music":7,"effects":-1,"hidden":["x","defeat"]}',
      { ...FIRST, music: 1, effects: 0, hidden: ['defeat'] },
    ],
  ])('makes the best of %s', (_what, text, expected) => {
    keep(text)
    expect(choices().current).toEqual(expected)
  })

  it('stores nothing for a visitor who wants that, and still holds until the page is left', () => {
    chooseToKeep('replay-player', false)
    const now = choices()
    act(() => choosePlayer({ music: 0.1 }))
    expect(window.localStorage.getItem('replay-player')).toBeNull()
    expect(now.current.music).toBe(0.1)
  })

  it('holds until the page is left in a browser that stores nothing', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const now = choices()
    act(() => choosePlayer({ music: 0.4 }))
    expect(now.current.music).toBe(0.4)
  })
})
