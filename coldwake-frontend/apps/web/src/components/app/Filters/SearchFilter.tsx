'use client'

import { useEffect, useState } from 'react'

import { Input } from '@/components/base/input'
import { Label } from '@/components/base/label'

import { useFilterParams } from './useFilterParams'

const DEBOUNCE_MS = 300

/** A search box narrowing a listing on the server, as the address bar's `name`, once typing pauses. */
export function SearchFilter({ name, label, placeholder }: { name: string; label: string; placeholder?: string }) {
  const { held, show } = useFilterParams()
  const [typed, setTyped] = useState(held(name))

  useEffect(() => {
    if (typed.trim() === held(name)) {
      return
    }
    const timer = setTimeout(() => show(name, typed.trim()), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [typed, name, held, show])

  return (
    <div>
      <Label htmlFor={`filter-${name}`} className="sr-only">
        {label}
      </Label>
      <Input
        id={`filter-${name}`}
        type="search"
        className="h-9 w-full sm:w-56"
        placeholder={placeholder || label}
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
      />
    </div>
  )
}
