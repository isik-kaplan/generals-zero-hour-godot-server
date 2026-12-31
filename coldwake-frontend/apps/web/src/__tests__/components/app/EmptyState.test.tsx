import { EmptyState } from '@/components/app/EmptyState'

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

describe('EmptyState', () => {
  it('says what it is given in the middle', () => {
    const { container } = render(<EmptyState className="extra">No groups.</EmptyState>)

    expect((container.firstChild as HTMLElement).className).toBe('flex justify-center px-4 py-10 extra')
    expect(screen.getByText('No groups.').className).toBe('max-w-prose text-center text-sm text-muted-foreground')
  })
})
