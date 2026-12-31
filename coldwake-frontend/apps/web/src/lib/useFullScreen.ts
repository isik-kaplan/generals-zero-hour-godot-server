import { type RefObject, useEffect, useState } from 'react'

/** Full screen for an element. Where the browser gives that to videos alone, as on iPhones, it fills the window instead,
 *  as a popover: above everything, and moved nowhere, which would load the frame in it anew. */
export function useFullScreen(element: RefObject<HTMLElement | null>) {
  const [full, setFull] = useState(false)

  useEffect(() => {
    const follow = () => setFull(document.fullscreenElement !== null && document.fullscreenElement === element.current)
    document.addEventListener('fullscreenchange', follow)
    return () => document.removeEventListener('fullscreenchange', follow)
  }, [element])

  const enter = async () => {
    const it = element.current!
    try {
      await it.requestFullscreen()
    } catch {
      it.setAttribute('popover', 'manual')
      it.showPopover()
      setFull(true)
    }
  }
  const leave = () => {
    if (document.fullscreenElement) return void document.exitFullscreen()
    element.current?.removeAttribute('popover')
    setFull(false)
  }
  return { full, leave, toggle: () => (full ? leave() : void enter()) }
}
