import { useSyncExternalStore } from 'react'

import { KINDS, type Kind } from '@/lib/moments'
import { mayKeep } from '@/lib/storageChoices'

const KEY = 'replay-player'
const CHANGED = 'replay-player'

/** What somebody set at the replay player: each volume from 0 to 1, whether it is heard, and the marks not shown. */
export type PlayerChoices = { music: number; musicOn: boolean; effects: number; effectsOn: boolean; hidden: Kind[] }

// Music is off at first: a piece is 4 MB to load.
const FIRST: PlayerChoices = { music: 0.6, musicOn: false, effects: 1, effectsOn: true, hidden: [] }

// For a browser that stores nothing, or a visitor who wants nothing kept: it holds until the page is left.
let unsaved = ''

function written(): string {
  try {
    return window.localStorage.getItem(KEY) ?? unsaved
  } catch {
    return unsaved
  }
}

function choicesIn(text: string): PlayerChoices {
  let said: Partial<Record<keyof PlayerChoices, unknown>> = {}
  try {
    said = Object(JSON.parse(text))
  } catch {
    // Nothing yet, or not what this wrote.
  }
  const volume = (value: unknown, first: number) =>
    typeof value === 'number' ? Math.min(1, Math.max(0, value)) : first
  const on = (value: unknown, first: boolean) => (typeof value === 'boolean' ? value : first)
  const { hidden } = said
  return {
    music: volume(said.music, FIRST.music),
    musicOn: on(said.musicOn, FIRST.musicOn),
    effects: volume(said.effects, FIRST.effects),
    effectsOn: on(said.effectsOn, FIRST.effectsOn),
    hidden: Array.isArray(hidden) ? KINDS.filter((kind) => hidden.includes(kind)) : FIRST.hidden,
  }
}

export function choosePlayer(changed: Partial<PlayerChoices>): void {
  const text = JSON.stringify({ ...choicesIn(written()), ...changed })
  unsaved = text
  try {
    if (mayKeep(KEY)) window.localStorage.setItem(KEY, text)
  } catch {
    // It holds until the page is left.
  }
  window.dispatchEvent(new Event(CHANGED))
}

// `storage` is another tab's change.
function subscribe(changed: () => void) {
  window.addEventListener('storage', changed)
  window.addEventListener(CHANGED, changed)
  return () => {
    window.removeEventListener('storage', changed)
    window.removeEventListener(CHANGED, changed)
  }
}

export function usePlayerChoices(): PlayerChoices {
  // The text is what is compared: choices read anew would never be the same.
  return choicesIn(useSyncExternalStore(subscribe, written, () => ''))
}
