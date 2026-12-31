'use client'

import { useId, useState } from 'react'

import { Input } from '@/components/base/input'
import { Label } from '@/components/base/label'

import { type RemotePage, useRemoteOptions } from '@/lib/useRemoteOptions'
import { cn } from '@/lib/utils'

export type RemoteComboboxProps = {
  label: string
  // Named by the caller, so a chosen value reads as a name before anything is typed.
  value: string
  valueLabel?: string
  // Shown when nothing is chosen, and the option that clears it.
  anyLabel: string
  placeholder: string
  searchingLabel: string
  emptyLabel: string
  /** What the reader presses, or what the observer announces while it fetches. */
  moreLabel: string
  search: (term: string, page: number) => Promise<RemotePage>
  onPick: (value: string) => void
  // A button for a costly search or a list meant to be narrowed rather than scrolled.
  more?: 'observer' | 'button'
  className?: string
}

// Searches the server as you type, reaching rows a first page never had.
export function RemoteCombobox({
  label,
  value,
  valueLabel,
  anyLabel,
  placeholder,
  searchingLabel,
  emptyLabel,
  moreLabel,
  search,
  onPick,
  more = 'observer',
  className,
}: RemoteComboboxProps) {
  const id = useId()
  const [term, setTerm] = useState('')
  const [open, setOpen] = useState(false)
  const { options, answered, searching, hasMore, loadingMore, watching, loadMore, sentinel } = useRemoteOptions({
    search,
    term,
    open,
    more,
  })

  function choose(picked: string) {
    setOpen(false)
    setTerm('')
    onPick(picked)
  }

  const chosen = value ? (valueLabel ?? value) : anyLabel
  const optionLook = 'w-full px-3 py-2 text-left text-sm hover:bg-muted'
  const noteLook = 'px-3 py-2 text-sm text-muted-foreground'

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          autoComplete="off"
          placeholder={placeholder}
          value={open ? term : chosen}
          onFocus={() => setOpen(true)}
          onChange={(event) => setTerm(event.target.value)}
          onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
          // Late enough for a click on an option to land first.
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
        {open && (
          <ul
            id={`${id}-list`}
            role="listbox"
            className="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto border border-border bg-background shadow-sm"
          >
            <li>
              <button
                type="button"
                role="option"
                aria-selected={!value}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose('')}
                className={optionLook}
              >
                {anyLabel}
              </button>
            </li>
            {searching && <li className={noteLook}>{searchingLabel}</li>}
            {!searching && answered && options.length === 0 && <li className={noteLook}>{emptyLabel}</li>}
            {!searching &&
              options.map((option) => (
                <li key={option.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={option.value === value}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(option.value)}
                    className={optionLook}
                  >
                    {option.label}
                  </button>
                </li>
              ))}
            {!searching && hasMore && (
              <li ref={sentinel} className={noteLook}>
                {watching ? (
                  moreLabel
                ) : (
                  <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={loadMore}
                    disabled={loadingMore}
                    className="hover:underline disabled:opacity-50"
                  >
                    {moreLabel}
                  </button>
                )}
              </li>
            )}
          </ul>
        )}
      </div>
    </div>
  )
}
