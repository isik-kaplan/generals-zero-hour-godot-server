import { headers } from 'next/headers'

import { AdminPage } from '@/components/app-admin/AdminPage'
import { visit } from '@/components/app-admin/pages/visit'
import { DisputedMatches } from '@/components/app-matches/DisputedMatches'
import { type Asked, LISTING_PAGE_SIZE, pageFrom } from '@/components/app/Filters/filterSpec'
import { Paginator } from '@/components/app/Paginator'

import { sUseTranslation } from '@/i18n'
import { maySeeDisputedMatches } from '@/lib/access'
import { siblingOrigin } from '@/lib/hosts'
import { requestOrigin } from '@/lib/requestOrigin'

/** Matches whose players' games told different stories. */
export default async function DisputedMatchesPage({ searchParams }: { searchParams: Promise<Asked> }) {
  const { api, t: admin } = await visit(maySeeDisputedMatches)
  const { t } = await sUseTranslation(['matches'])
  const site = siblingOrigin(requestOrigin(await headers()), null)
  const page = pageFrom(await searchParams)
  const { data } = await api.disputedMatches({ page, page_size: LISTING_PAGE_SIZE })

  return (
    <AdminPage title={admin('auth:adminDisputedMatches')} description={t('matches:disputesHint')}>
      <DisputedMatches matches={data?.results ?? []} site={site} t={t} />
      {await Paginator({ queryParams: {}, currentPage: page, totalPages: data?.total_pages ?? 0 })}
    </AdminPage>
  )
}
