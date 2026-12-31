import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'

export type RemoteOption = { value: string; label: string }

/** `hasMore` comes from the endpoint: a full last page looks like more. */
export type RemotePage = { options: RemoteOption[]; hasMore: boolean }

const FIRST_PAGE = 1
const DEBOUNCE_MS = 250
const NOTHING: RemotePage = { options: [], hasMore: false }

/** A paginated listing as a page of options; `total_pages`, since a full last page looks like more. */
export function pageOf<Row>(
  data: { total_pages: number; results: Row[] } | undefined,
  page: number,
  option: (row: Row) => RemoteOption
): RemotePage {
  return data ? { options: data.results.map(option), hasMore: page < data.total_pages } : NOTHING
}

/** The server's options for what is typed, while `open`: the next page is fetched as `sentinel` scrolls into sight, or
 *  by `loadMore` where nothing watches for that. */
export function useRemoteOptions({
  search,
  term,
  open,
  more = 'observer',
}: {
  search: (term: string, page: number) => Promise<RemotePage>
  term: string
  open: boolean
  // A button for a costly search or a list meant to be narrowed rather than scrolled.
  more?: 'observer' | 'button'
}): {
  options: RemoteOption[]
  answered: boolean
  searching: boolean
  hasMore: boolean
  loadingMore: boolean
  watching: boolean
  loadMore: () => Promise<void>
  sentinel: RefObject<HTMLLIElement | null>
} {
  const [options, setOptions] = useState<RemoteOption[]>([])
  // Else an empty list on open would say "nothing matched".
  const [answered, setAnswered] = useState(false)
  const [searching, setSearching] = useState(false)
  const [page, setPage] = useState(FIRST_PAGE)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const fetching = useRef(false)
  // Which search is current, so a stale answer neither overwrites nor appends.
  const latest = useRef(0)

  useEffect(() => {
    if (!open) {
      return
    }
    latest.current += 1
    const mine = latest.current
    // Set inside the timer: in the effect it would render per keystroke and flash.
    const timer = setTimeout(async () => {
      setSearching(true)
      const found = await search(term, FIRST_PAGE).catch(() => NOTHING)
      if (mine === latest.current) {
        setOptions(found.options)
        setHasMore(found.hasMore)
        setPage(FIRST_PAGE)
        setSearching(false)
        setAnswered(true)
      }
    }, DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [term, open, search])

  const loadMore = useCallback(async () => {
    // A ref, not state: the observer can fire again before React commits, asking for a page twice.
    if (fetching.current) {
      return
    }
    const mine = latest.current
    fetching.current = true
    setLoadingMore(true)
    const next = await search(term, page + 1).catch(() => NOTHING)
    if (mine === latest.current) {
      setOptions((held) => [...held, ...next.options])
      setHasMore(next.hasMore)
      setPage(page + 1)
    }
    fetching.current = false
    setLoadingMore(false)
  }, [search, term, page])

  const sentinel = useRef<HTMLLIElement | null>(null)
  // Absent outside a browser and in jsdom; the watcher then degrades to the button, not to nothing.
  const watching = more === 'observer' && typeof IntersectionObserver !== 'undefined'
  useEffect(() => {
    const watched = sentinel.current
    if (!watching || !watched) {
      return
    }
    const watcher = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && loadMore(), {
      // Against the list rather than the viewport: the list is what scrolls.
      root: watched.parentElement,
    })
    watcher.observe(watched)
    return () => watcher.disconnect()
  }, [watching, loadMore, options])

  return { options, answered, searching, hasMore, loadingMore, watching, loadMore, sentinel }
}
