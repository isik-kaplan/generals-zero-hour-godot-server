import { CONFIG } from '@/config/public'

import type { ApiType } from '@coldwake-server/api'

type Me = ApiType<'User'>

/** Whether there are applications here at all - the backend's OAUTH_PROVIDER__MODE, as it answers for `me`. */
export function applicationsAreOn(me: Me | undefined): boolean {
  return me?.applications_on === true
}

/** Whether people are asked for a second factor at all - the backend's MFA__ENABLED. */
export function mfaIsOn(): boolean {
  return CONFIG.MFA.ENABLED
}

/** Who reads everybody's account - the backend's `may_see_every_account`, for a person in a session. */
export function maySeePeople(me: Me): boolean {
  return me.is_staff || me.permissions.includes('users:manage:user')
}

/** Holders of `users:manage:user` - the backend's MayManageUsers, for a change. */
export function mayManagePeople(me: Me): boolean {
  return me.is_superuser || me.permissions.includes('users:manage:user')
}

/** Holders of `users:delete:user` - the backend's MayDeleteUsers, before its refusals. */
export function mayDeletePeople(me: Me): boolean {
  return me.is_superuser || me.permissions.includes('users:delete:user')
}

/** Whether `me` may delete `person`'s account - MayDeleteUsers and its refusals: never their own, and a superuser's
 *  only by a superuser. */
export function mayDeletePerson(me: Me, person: ApiType<'ManagedUser'>): boolean {
  return mayDeletePeople(me) && person.id !== me.id && (person.is_superuser !== true || me.is_superuser)
}

/** Whether `me` may make `person` a link for a new password - the backend's MayMakePasswordLinks: a superuser, and never
 *  for themselves. */
export function mayMakePasswordLink(me: Me, person: ApiType<'ManagedUser'>): boolean {
  return me.is_superuser && person.id !== me.id && person.is_active === true
}

/** Whether `me` may have a copy of `person`'s data prepared for them - the backend's MayExportForPeople and its
 *  refusals: never their own, nor one for somebody who can't sign in to download it. */
export function mayExportFor(me: Me, person: ApiType<'ManagedUser'>): boolean {
  return (
    (me.is_superuser || me.permissions.includes('users:export:user')) &&
    person.id !== me.id &&
    person.is_active === true
  )
}

/** Superusers, while there are applications - the backend's MayReviewApplications. */
export function mayReviewApplications(me: Me): boolean {
  return me.is_superuser && applicationsAreOn(me)
}

/** Staff - the backend's IsAdminUser. */
export function maySeeDisputedMatches(me: Me): boolean {
  return me.is_staff
}

/** Holders of `users:manage:site_settings` - the backend's MayManageSiteSettings, for a change. */
export function mayChangeSiteSettings(me: Me): boolean {
  return me.is_superuser || me.permissions.includes('users:manage:site_settings')
}

/** Staff keep the read they had without the permission to change anything. */
export function maySeeSiteSettings(me: Me): boolean {
  return me.is_staff || mayChangeSiteSettings(me)
}

/** Holders of `scheduling:manage:scheduled_task` - the backend's MayManageScheduledTasks, for an act. */
export function mayRunScheduledTasks(me: Me): boolean {
  return me.is_superuser || me.permissions.includes('scheduling:manage:scheduled_task')
}
/** Holders of `tasks:view:task_run` - the backend's MAY_SEE. */
export function maySeeTaskRuns(me: Me): boolean {
  return me.is_superuser || me.permissions.includes('tasks:view:task_run')
}

/** Holders of `notifications:manage:notice_policy` - the backend's MayManageNoticePolicies, for a change. */
export function mayChangeNoticePolicies(me: Me): boolean {
  return me.is_superuser || me.permissions.includes('notifications:manage:notice_policy')
}

/** Staff see the kinds without the permission to change who gets them. */
export function maySeeNoticePolicies(me: Me): boolean {
  return me.is_staff || mayChangeNoticePolicies(me)
}

/** Holders of `notifications:send:one_off_notice` - the backend's MaySendOneOffNotices, for a change. */
export function maySendOneOffNotices(me: Me): boolean {
  return me.is_superuser || me.permissions.includes('notifications:send:one_off_notice')
}

/** Holders of `notifications:force:one_off_notice`, whose notices also reach people who turned such notices off. */
export function mayForceOneOffNotices(me: Me): boolean {
  return me.is_superuser || me.permissions.includes('notifications:force:one_off_notice')
}

/** Staff see what was sent, and to whom, without the permission to send. */
export function maySeeOneOffNotices(me: Me): boolean {
  return me.is_staff || maySendOneOffNotices(me)
}

/** Staff see the tasks without the permission to act on them. */
export function maySeeScheduledTasks(me: Me): boolean {
  return me.is_staff || mayRunScheduledTasks(me)
}

/** Holders of `documents:manage:legal` - the backend's MayManageDocuments, for a change. */
export function mayManageDocuments(me: Me): boolean {
  return me.is_superuser || me.permissions.includes('documents:manage:legal')
}

/** Staff read every version, drafts included, without the permission to change one. */
export function maySeeDocuments(me: Me): boolean {
  return me.is_staff || mayManageDocuments(me)
}

/** Holders of `attachments:manage:attachment` - the backend's MayManageAttachments, for a change - while
 *  attachments are on at all. */
export function mayManageAttachments(me: Me): boolean {
  return CONFIG.ATTACHMENTS.ENABLED && (me.is_superuser || me.permissions.includes('attachments:manage:attachment'))
}

/** Staff read every file and library without the permission to change one, while attachments are on. */
export function maySeeAttachments(me: Me): boolean {
  return CONFIG.ATTACHMENTS.ENABLED && (me.is_staff || mayManageAttachments(me))
}

/** Changing a group is a grant to everybody in it - the backend's may_grant. */
export function mayChangeGroups(me: Me): boolean {
  return me.is_superuser || (me.is_staff && me.permissions.includes('users:grant:rights'))
}

/** Staff, superusers and holders of `features:grant:feature` - the backend's MayGrantFeatures, for reading. */
export function maySeeFeatures(me: Me): boolean {
  return me.is_staff || me.is_superuser || me.permissions.includes('features:grant:feature')
}

/** Holders of `features:grant:feature` - the backend's MayGrantFeatures, for a grant, a revoke, a force. */
export function mayGrantFeatures(me: Me): boolean {
  return me.is_superuser || me.permissions.includes('features:grant:feature')
}

/** Whoever has any part of the admin to see. */
export function mayEnterAdmin(me: Me): boolean {
  return (
    maySeePeople(me) ||
    mayReviewApplications(me) ||
    maySeeSiteSettings(me) ||
    maySeeScheduledTasks(me) ||
    maySeeTaskRuns(me) ||
    maySeeNoticePolicies(me) ||
    maySeeOneOffNotices(me) ||
    maySeeDocuments(me) ||
    maySeeAttachments(me) ||
    maySeeFeatures(me)
  )
}
