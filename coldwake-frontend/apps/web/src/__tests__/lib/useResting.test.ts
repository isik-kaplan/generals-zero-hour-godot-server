import { useResting } from '@/lib/useResting'

import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

it('rests three seconds after the last movement, and only while it counts', () => {
  const { result, rerender } = renderHook(({ counts }) => useResting(counts), { initialProps: { counts: true } })
  const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
  act(() => result.current[1]())
  pass(2000)
  act(() => result.current[1]())
  pass(2999)
  expect(result.current[0]).toBe(false)
  pass(1)
  expect(result.current[0]).toBe(true)

  rerender({ counts: false })
  expect(result.current[0]).toBe(false)
  rerender({ counts: true })
  act(() => result.current[1]())
  expect(result.current[0]).toBe(false)
})
