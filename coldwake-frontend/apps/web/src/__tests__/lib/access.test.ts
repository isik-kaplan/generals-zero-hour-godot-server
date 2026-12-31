import {
  applicationsAreOn,
  mayChangeGroups,
  mayChangeNoticePolicies,
  mayChangeSiteSettings,
  mayDeletePeople,
  mayDeletePerson,
  mayEnterAdmin,
  mayExportFor,
  mayForceOneOffNotices,
  mayMakePasswordLink,
  mayManageAttachments,
  mayManageDocuments,
  mayReviewApplications,
  mayRunScheduledTasks,
  maySeeAttachments,
  maySeeDocuments,
  maySeeNoticePolicies,
  maySeeOneOffNotices,
  maySeePeople,
  maySeeScheduledTasks,
  maySeeSiteSettings,
  maySeeTaskRuns,
  maySendOneOffNotices,
  mfaIsOn,
} from '@/lib/access'

import { beforeEach, describe, expect, it, vi } from 'vitest'

const CONFIG = vi.hoisted(() => ({
  WEBHOOKS: { ENABLED: true },
  BILLING: { ENABLED: true },
  MFA: { ENABLED: true },
  ATTACHMENTS: { ENABLED: true },
}))
vi.mock('@/config/public', () => ({ CONFIG }))

function me(
  fields: { is_staff?: boolean; is_superuser?: boolean; permissions?: string[]; applications_on?: boolean } = {}
) {
  return {
    is_staff: false,
    is_superuser: false,
    permissions: [],
    applications_on: true,
    ...fields,
  } as unknown as Parameters<typeof maySeePeople>[0]
}

describe('access', () => {
  beforeEach(() => {
    CONFIG.WEBHOOKS.ENABLED = true
    CONFIG.ATTACHMENTS.ENABLED = true
  })

  it('has applications only while the server says it lets apps in, for somebody it knows', () => {
    expect(applicationsAreOn(me())).toBe(true)
    expect(applicationsAreOn(me({ applications_on: false }))).toBe(false)
    expect(applicationsAreOn(undefined)).toBe(false)
  })

  it.each([true, false])('asks for a second factor only while MFA is on: %s', (on) => {
    CONFIG.MFA.ENABLED = on

    expect(mfaIsOn()).toBe(on)
    CONFIG.MFA.ENABLED = true
  })

  it('shows people to staff and to whoever may manage them, and to nobody else', () => {
    expect(maySeePeople(me({ is_staff: true }))).toBe(true)
    expect(maySeePeople(me({ permissions: ['users:manage:user'] }))).toBe(true)
    expect(maySeePeople(me({ permissions: ['users:grant:rights'] }))).toBe(false)
    expect(maySeePeople(me())).toBe(false)
  })

  it('has superusers and holders of users:manage:site_settings change the site settings, and staff only see them', () => {
    expect(mayChangeSiteSettings(me({ is_superuser: true }))).toBe(true)
    expect(mayChangeSiteSettings(me({ permissions: ['users:manage:site_settings'] }))).toBe(true)
    expect(mayChangeSiteSettings(me({ is_staff: true }))).toBe(false)
    expect(maySeeSiteSettings(me({ is_staff: true }))).toBe(true)
    expect(maySeeSiteSettings(me({ permissions: ['users:manage:site_settings'] }))).toBe(true)
    expect(maySeeSiteSettings(me({ permissions: ['users:manage:user'] }))).toBe(false)
  })

  it('has superusers and holders of notifications:manage:notice_policy change who gets a notice, and staff only see it', () => {
    expect(mayChangeNoticePolicies(me({ is_superuser: true }))).toBe(true)
    expect(mayChangeNoticePolicies(me({ permissions: ['notifications:manage:notice_policy'] }))).toBe(true)
    expect(mayChangeNoticePolicies(me({ is_staff: true }))).toBe(false)
    expect(maySeeNoticePolicies(me({ is_staff: true }))).toBe(true)
    expect(maySeeNoticePolicies(me({ is_superuser: true }))).toBe(true)
    expect(maySeeNoticePolicies(me({ permissions: ['notifications:manage:notice_policy'] }))).toBe(true)
    expect(maySeeNoticePolicies(me({ permissions: ['users:manage:user'] }))).toBe(false)
  })

  it('has superusers and holders send an announcement, others force one, and staff only see what was sent', () => {
    const [send, force] = ['notifications:send:one_off_notice', 'notifications:force:one_off_notice']
    expect(maySendOneOffNotices(me({ is_superuser: true }))).toBe(true)
    expect(maySendOneOffNotices(me({ permissions: [send] }))).toBe(true)
    expect(maySendOneOffNotices(me({ is_staff: true }))).toBe(false)
    expect(mayForceOneOffNotices(me({ is_superuser: true }))).toBe(true)
    expect(mayForceOneOffNotices(me({ permissions: [force] }))).toBe(true)
    expect(mayForceOneOffNotices(me({ is_staff: true, permissions: [send] }))).toBe(false)
    expect(maySeeOneOffNotices(me({ is_staff: true }))).toBe(true)
    expect(maySeeOneOffNotices(me({ permissions: [send] }))).toBe(true)
    expect(maySeeOneOffNotices(me({ permissions: ['users:manage:user'] }))).toBe(false)
    expect(mayEnterAdmin(me({ permissions: [send] }))).toBe(true)
  })

  it('has superusers and holders of scheduling:manage:scheduled_task run the tasks, and staff only see them', () => {
    expect(mayRunScheduledTasks(me({ is_superuser: true }))).toBe(true)
    expect(mayRunScheduledTasks(me({ permissions: ['scheduling:manage:scheduled_task'] }))).toBe(true)
    expect(mayRunScheduledTasks(me({ is_staff: true }))).toBe(false)
    expect(maySeeScheduledTasks(me({ is_staff: true }))).toBe(true)
    expect(maySeeScheduledTasks(me({ permissions: ['scheduling:manage:scheduled_task'] }))).toBe(true)
    expect(maySeeScheduledTasks(me({ permissions: ['users:manage:user'] }))).toBe(false)
  })

  it('has superusers and holders of attachments:manage:attachment change the attachments, and staff read them', () => {
    expect(mayManageAttachments(me({ is_superuser: true }))).toBe(true)
    expect(mayManageAttachments(me({ permissions: ['attachments:manage:attachment'] }))).toBe(true)
    expect(mayManageAttachments(me({ is_staff: true }))).toBe(false)
    expect(maySeeAttachments(me({ is_staff: true }))).toBe(true)
    expect(maySeeAttachments(me({ permissions: ['attachments:manage:attachment'] }))).toBe(true)
    expect(maySeeAttachments(me({ permissions: ['users:manage:user'] }))).toBe(false)
  })

  it('shows and changes no attachment while attachments are off, whoever asks', () => {
    CONFIG.ATTACHMENTS.ENABLED = false

    expect(mayManageAttachments(me({ is_superuser: true }))).toBe(false)
    expect(maySeeAttachments(me({ is_superuser: true, is_staff: true }))).toBe(false)
    expect(mayEnterAdmin(me({ permissions: ['attachments:manage:attachment'] }))).toBe(false)
  })

  it('has superusers and holders of documents:manage:legal write the documents, and staff read them', () => {
    expect(mayManageDocuments(me({ is_superuser: true }))).toBe(true)
    expect(mayManageDocuments(me({ permissions: ['documents:manage:legal'] }))).toBe(true)
    expect(mayManageDocuments(me({ is_staff: true }))).toBe(false)
    expect(maySeeDocuments(me({ is_staff: true }))).toBe(true)
    expect(maySeeDocuments(me({ permissions: ['documents:manage:legal'] }))).toBe(true)
    expect(maySeeDocuments(me({ permissions: ['users:manage:user'] }))).toBe(false)
  })

  it('has whoever may grant change the groups: superusers, and staff holding users:grant:rights', () => {
    expect(mayChangeGroups(me({ is_superuser: true }))).toBe(true)
    expect(mayChangeGroups(me({ is_staff: true, permissions: ['users:grant:rights'] }))).toBe(true)
    expect(mayChangeGroups(me({ is_staff: true }))).toBe(false)
    expect(mayChangeGroups(me({ permissions: ['users:grant:rights'] }))).toBe(false)
  })

  it('lets holders of users:delete:user delete somebody else, and a superuser only a superuser', () => {
    const deleter = { ...me({ permissions: ['users:delete:user'] }), id: 'u1' }
    const root = { ...me({ is_superuser: true }), id: 'u1' }
    const bob = { id: 'u2', is_superuser: false } as Parameters<typeof mayDeletePerson>[1]

    expect(mayDeletePerson(deleter, bob)).toBe(true)
    expect(mayDeletePerson({ ...me(), id: 'u1' }, bob)).toBe(false)
    expect(mayDeletePerson(deleter, { ...bob, id: 'u1' })).toBe(false)
    expect(mayDeletePerson(deleter, { ...bob, is_superuser: true })).toBe(false)
    expect(mayDeletePerson(root, { ...bob, is_superuser: true })).toBe(true)
  })

  it('lets only a superuser make a link for a new password, and never for themselves', () => {
    const root = { ...me({ is_superuser: true }), id: 'u1' }
    const bob = { id: 'u2', is_active: true } as Parameters<typeof mayMakePasswordLink>[1]

    expect(mayMakePasswordLink(root, bob)).toBe(true)
    expect(mayMakePasswordLink(root, { ...bob, id: 'u1' })).toBe(false)
    expect(mayMakePasswordLink(root, { ...bob, is_active: false })).toBe(false)
    expect(mayMakePasswordLink({ ...me({ permissions: ['users:manage:user'] }), id: 'u1' }, bob)).toBe(false)
  })

  it('lets holders of users:export:user have the data of somebody else who can sign in prepared', () => {
    const exporter = { ...me({ permissions: ['users:export:user'] }), id: 'u1' }
    const root = { ...me({ is_superuser: true }), id: 'u1' }
    const bob = { id: 'u2', is_active: true } as Parameters<typeof mayExportFor>[1]

    expect(mayExportFor(exporter, bob)).toBe(true)
    expect(mayExportFor(root, bob)).toBe(true)
    expect(mayExportFor({ ...me({ permissions: ['users:manage:user'] }), id: 'u1' }, bob)).toBe(false)
    expect(mayExportFor(exporter, { ...bob, id: 'u1' })).toBe(false)
    expect(mayExportFor(root, { ...bob, is_active: false })).toBe(false)
  })

  it('lets superusers and holders of users:delete:user delete accounts in bulk', () => {
    expect(mayDeletePeople(me({ permissions: ['users:delete:user'] }))).toBe(true)
    expect(mayDeletePeople(me({ is_superuser: true }))).toBe(true)
    expect(mayDeletePeople(me({ permissions: ['users:manage:user'] }))).toBe(false)
  })

  it('lets into the admin whoever has a part of it to see', () => {
    expect(mayEnterAdmin(me({ permissions: ['users:manage:user'] }))).toBe(true)
    expect(mayEnterAdmin(me({ permissions: ['users:manage:site_settings'] }))).toBe(true)
    expect(mayEnterAdmin(me({ permissions: ['scheduling:manage:scheduled_task'] }))).toBe(true)
    expect(mayEnterAdmin(me({ permissions: ['notifications:manage:notice_policy'] }))).toBe(true)
    expect(mayEnterAdmin(me({ permissions: ['documents:manage:legal'] }))).toBe(true)
    expect(mayEnterAdmin(me({ permissions: ['attachments:manage:attachment'] }))).toBe(true)
    expect(mayEnterAdmin(me({ is_superuser: true }))).toBe(true)
    expect(mayEnterAdmin(me())).toBe(false)
  })

  it('shows what ran to superusers and holders of tasks:view:task_run, and lets them in for it', () => {
    const seeing = me({ permissions: ['tasks:view:task_run'] })
    expect(maySeeTaskRuns(me({ is_superuser: true }))).toBe(true)
    expect(maySeeTaskRuns(seeing)).toBe(true)
    expect(maySeeTaskRuns(me({ is_staff: true }))).toBe(false)
    expect(mayEnterAdmin(seeing)).toBe(true)
  })

  it('has superusers review applications, while there are any', () => {
    expect(mayReviewApplications(me({ is_superuser: true }))).toBe(true)
    expect(mayReviewApplications(me({ is_staff: true }))).toBe(false)
    expect(mayReviewApplications(me({ is_superuser: true, applications_on: false }))).toBe(false)
  })
})
