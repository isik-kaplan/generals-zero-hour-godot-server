import Link from 'next/link'

import { PeopleBulkActions } from '@/components/app-admin/PeopleBulkActions'
import { listPage } from '@/components/app-admin/pages/listPage'
import { Badge } from '@/components/base/badge'
import { Button } from '@/components/base/button'

import { mayDeletePeople, mayManagePeople, maySendOneOffNotices } from '@/lib/access'
import { audienceFrom, audienceQuery, peopleFilters } from '@/lib/peopleFilters'

import { people } from './resource'

/** Everybody's account, for whoever reads them all - staff, and holders of `users:manage:user`. */
export default listPage(people, {
  load: async ({ api, me }) => ({
    // The dialog says whether deleting erases or anonymizes, which only the backend knows.
    deletion:
      mayManagePeople(me) && mayDeletePeople(me) ? (await api.accountDeletion()).data?.deletion_mode : undefined,
  }),
  actions: ({ me, t, specs, asked }) => {
    const found = audienceQuery(audienceFrom(specs, asked)).toString()
    return (
      <>
        {maySendOneOffNotices(me) && (
          <Button variant="outline" render={<Link href={`/announcements/new?${found}`} />}>
            {t('auth:announceToThese')}
          </Button>
        )}
      </>
    )
  },
  filters: (_by, { api, t }) => peopleFilters(api, t),
  sort: ['username', 'email', 'created_at', 'last_login'],
  fields: (show, { t }) => {
    return [
      { ...show.own(people.named, t('auth:adminColumnName')), name: 'username' },
      show.text('email', t('auth:adminColumnEmail')),
      {
        label: t('auth:adminColumnStatus'),
        cell: (person) => (
          <div className="flex flex-wrap gap-1">
            {person.is_superuser && <Badge>{t('auth:peopleSuperuser')}</Badge>}
            {person.is_staff && <Badge variant="secondary">{t('auth:peopleStaff')}</Badge>}
            {!person.is_active && <Badge variant="outline">{t('auth:peopleInactive')}</Badge>}
            {person.email_refused_at && <Badge variant="destructive">{t('auth:peopleEmailRefusedBadge')}</Badge>}
            {person.labellings.map((each) => (
              <Badge key={each.label} variant="outline">
                {each.name}
              </Badge>
            ))}
          </div>
        ),
      },
      {
        ...show.day('last_login', t('auth:adminColumnLastLogin'), t('auth:peopleNeverSignedIn')),
        className: 'text-muted-foreground',
      },
    ]
  },
  bulk: { may: mayManagePeople, acts: ({ more }) => <PeopleBulkActions deletion={more.deletion} /> },
})
