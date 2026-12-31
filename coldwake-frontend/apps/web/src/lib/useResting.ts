import { useCallback, useEffect, useRef, useState } from 'react'

const REST_MS = 3000

/** Whether nobody has moved, touched or pressed anything for a while, and how to say that somebody did. Only while it
 *  `counts`. */
export function useResting(counts: boolean): [boolean, () => void] {
  const [resting, setResting] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const wake = useCallback(() => {
    setResting(false)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setResting(true), REST_MS)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  return [counts && resting, wake]
}
