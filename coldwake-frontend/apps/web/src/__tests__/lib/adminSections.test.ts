import { isAdminPath } from '@/lib/adminPaths'
import { adminSections } from '@/lib/adminSections'

import { describe, expect, it, vi } from 'vitest'

const CONFIG = vi.hoisted(() => ({
  ATTACHMENTS: { ENABLED: true },
  LEGAL_DOCUMENTS: { ENABLED: true },
  PERSONAL_ACCESS_TOKENS: { ENABLED: true },
  IMPERSONATION: { ENABLED: true },
  WEBHOOKS: { ENABLED: true },
  BILLING: { ENABLED: true },
}))
vi.mock('@/config/public', () => ({ CONFIG }))

type Me = Parameters<typeof adminSections>[0]
const me = (fields: Partial<Record<'is_staff' | 'is_superuser', boolean>> & { permissions?: string[] } = {}) =>
  ({ is_staff: false, is_superuser: false, permissions: [], applications_on: true, ...fields }) as unknown as Me
const hrefs = (asked: Me) => adminSections(asked).map((section) => section.href)

describe('adminSections', () => {
  it('lists every part for a staff superuser, in order', () => {
    expect(hrefs(me({ is_staff: true, is_superuser: true }))).toEqual([
      '/people',
      '/groups',
      '/labels',
      '/features',
      '/app-approvals',
      '/documents',
      '/attachments',
      '/libraries',
      '/notifications',
      '/announcements',
      '/disputed-matches',
      '/scheduled-tasks',
      '/task-runs',
      '/tasks',
      '/email-domains',
      '/settings',
    ])
  })

  it('keeps each group in one run, so every title shows once', () => {
    const groups = adminSections(me({ is_staff: true, is_superuser: true })).map((section) => section.group)
    expect(groups.filter((group, at) => group !== groups[at - 1])).toEqual(['people', 'access', 'content', 'system'])
  })

  it('lists the announcements for whoever may send one', () => {
    expect(hrefs(me({ permissions: ['notifications:send:one_off_notice'] }))).toEqual(['/announcements'])
  })

  it('lists the features for whoever may grant them, and nothing else of the staff pages', () => {
    expect(hrefs(me({ permissions: ['features:grant:feature'] }))).toEqual(['/features'])
  })

  it('lists the attachments and their libraries for whoever may change them', () => {
    expect(hrefs(me({ permissions: ['attachments:manage:attachment'] }))).toEqual(['/attachments', '/libraries'])
  })

  it('lists no attachments or libraries while they are switched off', () => {
    CONFIG.ATTACHMENTS.ENABLED = false

    const staff = hrefs(me({ is_staff: true, is_superuser: true }))
    expect(staff).not.toContain('/attachments')
    expect(staff).not.toContain('/libraries')
    CONFIG.ATTACHMENTS.ENABLED = true
  })

  it('lists the legal documents for whoever may write them', () => {
    expect(hrefs(me({ permissions: ['documents:manage:legal'] }))).toEqual(['/documents'])
  })

  it('lists no legal documents while they are switched off, but still the files', () => {
    CONFIG.LEGAL_DOCUMENTS.ENABLED = false

    const staff = hrefs(me({ is_staff: true }))
    expect(staff).not.toContain('/documents')
    expect(staff).toContain('/attachments')
    CONFIG.LEGAL_DOCUMENTS.ENABLED = true
  })

  it('lists the people, groups and labels alone for whoever only manages people', () => {
    expect(hrefs(me({ permissions: ['users:manage:user'] }))).toEqual(['/people', '/groups', '/labels'])
  })

  it('lists nothing for somebody with no part of it', () => {
    expect(hrefs(me())).toEqual([])
  })

  it('lists only paths the proxy serves as the admin, so a new section reaches its page', () => {
    const everything = adminSections(me({ is_staff: true, is_superuser: true }))

    expect(everything.length).toBeGreaterThan(0)
    for (const { href } of everything) expect(isAdminPath(href)).toBe(true)
  })
})
