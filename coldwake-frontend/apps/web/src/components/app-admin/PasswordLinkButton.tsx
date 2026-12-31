'use client'

import { useState } from 'react'

import { ConfirmButton } from '@/components/app/ConfirmButton'
import { OneTimeSecret } from '@/components/app/OneTimeSecret'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/base/dialog'

import { useClientTranslation } from '@/i18n/client'
import { usePageAct } from '@/lib/usePageAct'

/** Makes this person a link that sets a new password, for a superuser to hand over, and shows it this once. */
export function PasswordLinkButton({ person: { id, name } }: { person: { id: string; name: string } }) {
  const { t } = useClientTranslation(['auth'])
  const [link, setLink] = useState('')
  const { run, isRunning } = usePageAct(
    'password-link:make',
    (api, _: void, { key }) => api.makePasswordLink(id, key),
    {
      said: () => ({ failed: t('auth:passwordLinkError') }),
      onDone: ({ url }) => {
        setLink(url)
        return false
      },
    }
  )

  return (
    <>
      <ConfirmButton
        label={t('auth:passwordLink')}
        title={t('auth:passwordLinkTitle', { name })}
        hint={t('auth:passwordLinkHint')}
        confirm={t('auth:passwordLinkConfirm')}
        isRunning={isRunning}
        onConfirm={() => run()}
      />
      <Dialog open={Boolean(link)} onOpenChange={() => setLink('')}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('auth:passwordLinkMadeTitle', { name })}</DialogTitle>
            <DialogDescription>{t('auth:passwordLinkMadeHint')}</DialogDescription>
          </DialogHeader>
          <OneTimeSecret value={link} label={t('auth:passwordLink')} />
        </DialogContent>
      </Dialog>
    </>
  )
}
