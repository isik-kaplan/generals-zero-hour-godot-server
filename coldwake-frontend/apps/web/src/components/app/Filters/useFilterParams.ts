'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { startTransition, useOptimistic } from 'react'

import { ANY, searchWith } from '@isikk/core/listing'

// The URL is the filter, so a narrowed listing can be shared.
export function useFilterParams() {
  const router = useRouter()
  const pathname = usePathname()
  // Shown at once: more may be chosen before the page for the first has come.
  const [holding, setHolding] = useOptimistic(useSearchParams().toString())
  const searchParams = new URLSearchParams(holding)

  /** Each parameter set to what it's given: a list repeats it, and nothing clears it. */
  function showAll(changes: Record<string, string | string[]>) {
    const search = searchWith(searchParams, changes)
    startTransition(() => {
      setHolding(search.toString())
      router.push(`${pathname}?${search}`)
    })
  }

  return {
    /** What one filter currently holds, or '' - which every control reads as unset. */
    held: (name: string) => searchParams.get(name) ?? '',
    /** Every value of one that takes several. */
    heldAll: (name: string) => searchParams.getAll(name),
    show: (name: string, value: string) => showAll({ [name]: value === ANY ? '' : value }),
    showAll,
  }
}
