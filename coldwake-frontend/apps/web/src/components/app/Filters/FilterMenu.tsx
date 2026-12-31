'use client'

import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from 'react'

import { Check, ChevronDown, X } from 'lucide-react'

import { Input } from '@/components/base/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/base/popover'

import { useClientTranslation } from '@/i18n/client'
import { type RemotePage, useRemoteOptions } from '@/lib/useRemoteOptions'
import { cn } from '@/lib/utils'

import type { FilterOption } from './filterSpec'

// With more choices than this the list can be searched.
const EASILY_SEEN = 8
// What a list from the server is made wide enough for, in characters: nobody knows its names before.
const SEARCHED = 13
const STEPS: Record<string, (at: number, last: number) => number> = {
  ArrowDown: (at, last) => (at >= last ? 0 : at + 1),
  ArrowUp: (at, last) => (at <= 0 ? last : at - 1),
  Home: () => 0,
  End: (_, last) => last,
}

const NOTE = 'px-2 py-1.5 text-muted-foreground'

/** The one control every filter is: its name and what it holds in a field, which opens a list just as wide. `chosen`
 *  is what it holds, named, for rows the list has not loaded. */
export function FilterMenu({
  id,
  label,
  anyLabel,
  options = [],
  chosen,
  several = false,
  search,
  onToggle,
  onClear,
  children,
}: {
  id?: string
  label: string
  /** What holding nothing reads as. */
  anyLabel: string
  options?: FilterOption[]
  chosen: FilterOption[]
  several?: boolean
  /** Asks the server for the choices instead, by what is typed. */
  search?: (term: string, page: number) => Promise<RemotePage>
  /** A choice pressed, whether or not it was chosen. */
  onToggle: (option: FilterOption) => void
  onClear: () => void
  /** What more there is to say about the choice, beneath the list. */
  children?: ReactNode
}) {
  const { t } = useClientTranslation(['auth'])
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  const field = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const box = useRef<HTMLInputElement>(null)
  const listId = useId()
  const { sentinel, watching, loadMore, loadingMore, ...found } = useRemoteOptions({
    // Never called without: it isn't open then.
    search: search!,
    term,
    open: open && !!search,
  })

  const searched = !!search || options.length > EASILY_SEEN
  const wanted = term.trim().toLowerCase()
  const offered = search ? found.options : options.filter(({ label }) => label.toLowerCase().includes(wanted))
  const waiting = !!search && (found.searching || !found.answered)

  const [first, ...others] = chosen
  let held = anyLabel
  if (first) {
    // Without how many there are, which only helps to choose.
    held = first.label.replace(/ \(\d+\)$/, '')
    if (others.length > 0) held += ` +${others.length}`
  }
  // Room for the longest choice in the list, and for the field while it holds nothing.
  const longest = Math.max(search ? SEARCHED : 0, ...options.map((option) => option.label.length))
  const width = Math.max(longest + 1, label.length + anyLabel.length + 2)

  function show(opened: boolean) {
    setOpen(opened)
    if (!opened) setTerm('')
  }

  function choose(option: FilterOption) {
    onToggle(option)
    if (!several) show(false)
  }

  function step(event: KeyboardEvent) {
    const choices = [...list.current!.querySelectorAll<HTMLElement>('[role=option]')]
    const inBox = event.target === box.current
    const to = STEPS[event.key]
    if (!to || choices.length === 0 || (inBox && !event.key.startsWith('Arrow'))) return
    event.preventDefault()
    choices[to(choices.indexOf(document.activeElement as HTMLElement), choices.length - 1)].focus()
  }

  return (
    <Popover open={open} onOpenChange={show}>
      <div
        ref={field}
        style={{ '--field': `clamp(7rem, ${Math.ceil(width * 0.86)}ch + 2.9rem, 14rem)` } as React.CSSProperties}
        className={cn(
          'flex h-9 w-full border bg-card text-sm sm:w-(--field)',
          first ? 'border-primary' : 'border-input dark:bg-input/30'
        )}
      >
        <PopoverTrigger
          id={id}
          title={chosen.length > 0 ? chosen.map((each) => each.label).join(', ') : undefined}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-1 px-2.5 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <span className="shrink-0 text-muted-foreground">{label}:</span>{' '}
          <span className={cn('min-w-0 flex-1 truncate', first && 'font-medium')}>{held}</span>
          {!first && <ChevronDown aria-hidden className="size-4 shrink-0 opacity-60" />}
        </PopoverTrigger>
        {first && (
          <button
            type="button"
            aria-label={t('auth:filterRemove', { filter: label })}
            onClick={onClear}
            className="grid w-8 shrink-0 cursor-pointer place-items-center text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        )}
      </div>
      <PopoverContent
        anchor={field}
        align="start"
        aria-label={label}
        onKeyDown={step}
        // Where the choosing starts: what is typed, or the choice made before.
        initialFocus={() =>
          box.current ?? list.current?.querySelector<HTMLElement>('[aria-selected=true], [role=option]') ?? true
        }
        className="w-(--anchor-width) gap-0 p-0 text-sm"
      >
        {searched && (
          <Input
            ref={box}
            type="search"
            aria-label={t('auth:filterSearch', { filter: label })}
            aria-controls={listId}
            placeholder={t('auth:filterSearchPlaceholder')}
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            className="h-9 border-0 border-b px-2 focus-visible:ring-inset"
          />
        )}
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label={label}
          aria-multiselectable={several || undefined}
          className="max-h-64 overflow-y-auto py-1"
        >
          {!waiting &&
            offered.map((option) => {
              const on = chosen.some(({ value }) => value === option.value)
              return (
                <li key={option.value} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={on}
                    title={option.label}
                    onClick={() => choose(option)}
                    className="flex w-full cursor-pointer items-center gap-2 px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:py-2.5"
                  >
                    <Check aria-hidden className={cn('size-3.5 shrink-0 text-primary-ink', !on && 'invisible')} />
                    <span className="truncate">{option.label}</span>
                  </button>
                </li>
              )
            })}
          {!waiting && search && found.hasMore && (
            <li ref={sentinel} role="presentation" className={NOTE}>
              {watching ? (
                t('auth:adminPickMore')
              ) : (
                <button type="button" onClick={loadMore} disabled={loadingMore} className="hover:underline">
                  {t('auth:adminPickMore')}
                </button>
              )}
            </li>
          )}
        </ul>
        <p role="status" className={cn(NOTE, 'pt-0 empty:hidden')}>
          {waiting && t('auth:adminPickSearching')}
          {!waiting && offered.length === 0 && t('auth:adminPickEmpty')}
        </p>
        {children && <div className="border-t border-border p-2">{children}</div>}
        {first && (
          <button
            type="button"
            onClick={() => {
              onClear()
              show(false)
            }}
            className="cursor-pointer border-t border-border px-2 py-2 text-left text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            {t('auth:filterClear')}
          </button>
        )}
      </PopoverContent>
    </Popover>
  )
}

/** Beneath a list of several: whether each found must have all of them, asked once there are two. */
export function AllOfThem({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2">
      <input type="checkbox" checked={on} onChange={(event) => onChange(event.target.checked)} />
      <span className="min-w-0">{label}</span>
    </label>
  )
}
