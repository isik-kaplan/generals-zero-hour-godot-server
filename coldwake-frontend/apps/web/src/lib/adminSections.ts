import type { ApiType } from '@coldwake-server/api'

import {
  mayReviewApplications,
  maySeeAttachments,
  maySeeDisputedMatches,
  maySeeDocuments,
  maySeeFeatures,
  maySeeNoticePolicies,
  maySeeOneOffNotices,
  maySeePeople,
  maySeeScheduledTasks,
  maySeeSiteSettings,
  maySeeTaskRuns,
} from './access'
import { type AdminPath } from './adminPaths'
import { legalDocumentsAreOn } from './legalDocuments'

type Me = ApiType<'User'>

export type AdminSection = {
  href: AdminPath
  labelKey:
    | 'auth:adminPeople'
    | 'auth:adminGroups'
    | 'auth:adminLabels'
    | 'auth:adminApplications'
    | 'auth:adminSettings'
    | 'auth:adminEmailDomains'
    | 'auth:adminScheduledTasks'
    | 'auth:adminTaskRuns'
    | 'auth:adminTasks'
    | 'auth:adminDocuments'
    | 'auth:adminFeatures'
    | 'auth:adminNotifications'
    | 'auth:adminAnnouncements'
    | 'auth:adminDisputedMatches'
    | 'auth:adminTokens'
    | 'auth:adminSupportSessions'
    | 'auth:adminAttachments'
    | 'auth:adminLibraries'
    | 'auth:adminWebhooks'
    | 'auth:adminInvitations'
    | 'auth:adminJoinLinks'
    | 'auth:adminStoreEvents'
  // The titled run the navigation lists it under; settings sit apart, in the sidebar's footer.
  group: 'people' | 'access' | 'content' | 'system'
}

/** The parts of the admin `me` may see, in the order its navigation lists them, grouped. Paths are admin.<domain>'s. */
export function adminSections(me: Me): AdminSection[] {
  const sections: (AdminSection | false)[] = [
    maySeePeople(me) && { href: '/people', labelKey: 'auth:adminPeople', group: 'people' },
    maySeePeople(me) && { href: '/groups', labelKey: 'auth:adminGroups', group: 'people' },
    maySeePeople(me) && { href: '/labels', labelKey: 'auth:adminLabels', group: 'people' },
    maySeeFeatures(me) && { href: '/features', labelKey: 'auth:adminFeatures', group: 'access' },
    mayReviewApplications(me) && { href: '/app-approvals', labelKey: 'auth:adminApplications', group: 'access' },
    // Legal documents only while they're on: a bake that chose none has them off, with nothing to write.
    maySeeDocuments(me) &&
      legalDocumentsAreOn() && { href: '/documents', labelKey: 'auth:adminDocuments', group: 'content' },
    maySeeAttachments(me) && { href: '/attachments', labelKey: 'auth:adminAttachments', group: 'content' },
    maySeeAttachments(me) && { href: '/libraries', labelKey: 'auth:adminLibraries', group: 'content' },
    maySeeNoticePolicies(me) && { href: '/notifications', labelKey: 'auth:adminNotifications', group: 'content' },
    maySeeOneOffNotices(me) && { href: '/announcements', labelKey: 'auth:adminAnnouncements', group: 'content' },
    maySeeDisputedMatches(me) && { href: '/disputed-matches', labelKey: 'auth:adminDisputedMatches', group: 'content' },
    maySeeScheduledTasks(me) && { href: '/scheduled-tasks', labelKey: 'auth:adminScheduledTasks', group: 'system' },
    maySeeTaskRuns(me) && { href: '/task-runs', labelKey: 'auth:adminTaskRuns', group: 'system' },
    maySeeTaskRuns(me) && { href: '/tasks', labelKey: 'auth:adminTasks', group: 'system' },
    maySeeSiteSettings(me) && { href: '/email-domains', labelKey: 'auth:adminEmailDomains', group: 'system' },
    maySeeSiteSettings(me) && { href: '/settings', labelKey: 'auth:adminSettings', group: 'system' },
  ]
  return sections.filter((section) => section !== false)
}
