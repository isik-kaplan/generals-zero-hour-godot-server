import { useFullScreen } from '@/lib/useFullScreen'

import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

let element: HTMLElement
const screenIs = (now: Element | null) => {
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: now })
  act(() => void document.dispatchEvent(new Event('fullscreenchange')))
}

beforeEach(() => {
  element = document.createElement('section')
  element.showPopover = vi.fn()
  document.exitFullscreen = vi.fn(async () => {})
})
afterEach(() => screenIs(null))

it('asks the browser for it, and follows what becomes of it for this element alone', async () => {
  element.requestFullscreen = vi.fn(async () => {})
  const { result } = renderHook(() => useFullScreen({ current: element }))
  await act(async () => result.current.toggle())
  expect(element.requestFullscreen).toHaveBeenCalledOnce()
  expect(element.showPopover).not.toHaveBeenCalled()

  screenIs(document.body)
  expect(result.current.full).toBe(false)
  screenIs(element)
  expect(result.current.full).toBe(true)
  result.current.toggle()
  expect(document.exitFullscreen).toHaveBeenCalledOnce()
})

it('fills the window where the browser refuses, and gives it back', async () => {
  element.requestFullscreen = vi.fn(async () => {
    throw new Error('videos only')
  })
  const { result } = renderHook(() => useFullScreen({ current: element }))
  await act(async () => result.current.toggle())
  expect([result.current.full, element.getAttribute('popover')]).toEqual([true, 'manual'])
  act(() => result.current.leave())
  expect([result.current.full, element.hasAttribute('popover')]).toEqual([false, false])
})
