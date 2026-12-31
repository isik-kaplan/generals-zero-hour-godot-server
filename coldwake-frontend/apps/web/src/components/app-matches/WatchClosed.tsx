'use client'

import Link from 'next/link'

import { useEffect } from 'react'

import { Button } from '@/components/base/button'

import { useClientTranslation } from '@/i18n/client'
import { useSession } from '@/lib/SessionContext'
import { forgetGameFiles } from '@/lib/gameFiles'

/** Where only some accounts may watch, and this isn't one. Nothing of the game stays in their browser. */
export function WatchClosed({ here }: { here: string }) {
  const { t } = useClientTranslation(['matches'])
  const session = useSession()
  useEffect(() => void forgetGameFiles().catch(() => {}), [])
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p>{t('matches:watchClosed')}</p>
      {!session && (
        <Button render={<Link href={`/auth/login?next=${encodeURIComponent(here)}`} />}>
          {t('matches:watchLogin')}
        </Button>
      )}
    </div>
  )
}
