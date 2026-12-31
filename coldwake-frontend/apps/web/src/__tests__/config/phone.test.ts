import { describe, expect, it } from 'vitest'

describe('phoneRequirement', () => {
  it('is none, in a project generated without numbers', async () => {
    expect((await import('@/config/phone')).phoneRequirement()).toBe('none')
  })
})
