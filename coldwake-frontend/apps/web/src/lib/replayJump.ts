const JUMP = 'replay-jump'
const TIME = 'replay-time'

/** Asks the replay player on this page, if one runs, to go to so many seconds into the match. */
export function jumpTo(seconds: number): void {
  window.dispatchEvent(new CustomEvent(JUMP, { detail: seconds }))
}

/** Hears those wishes; gives back how to stop. */
export function onJump(go: (seconds: number) => void): () => void {
  const hear = (event: Event) => go((event as CustomEvent<number>).detail)
  window.addEventListener(JUMP, hear)
  return () => window.removeEventListener(JUMP, hear)
}

/** Says where in the match the replay player is, in seconds, or that it shows nothing any more. */
export function tellTime(seconds?: number): void {
  window.dispatchEvent(new CustomEvent(TIME, { detail: seconds }))
}

/** Hears that; gives back how to stop. */
export function onTime(show: (seconds?: number) => void): () => void {
  // An event's own word for nothing is null.
  const hear = (event: Event) => show((event as CustomEvent<number | null>).detail ?? undefined)
  window.addEventListener(TIME, hear)
  return () => window.removeEventListener(TIME, hear)
}
