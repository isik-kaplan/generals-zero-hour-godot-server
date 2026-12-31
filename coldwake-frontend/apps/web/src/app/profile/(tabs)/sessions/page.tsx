import { headers } from 'next/headers'

import { SessionsList } from '@/components/app-auth/SessionsList'

import { siblingOrigin } from '@/lib/hosts'
import { fetchOrigin } from '@/lib/requestOrigin'
import { visitorFetch } from '@/lib/visitor'

import { AuthApi } from '@coldwake-server/auth-api'

export default async function ProfileSessionsPage() {
  // Gating already happened one level up, in profile/layout.tsx.
  const requestHeaders = await headers()
  const authOrigin = siblingOrigin(fetchOrigin(requestHeaders), 'auth')
  const authApi = new AuthApi(authOrigin, {
    cookieHeader: requestHeaders.get('cookie') ?? undefined,
    baseFetch: visitorFetch(requestHeaders),
  })
  const { data } = await authApi.sessions()

  return <SessionsList initialSessions={data?.data ?? []} />
}
