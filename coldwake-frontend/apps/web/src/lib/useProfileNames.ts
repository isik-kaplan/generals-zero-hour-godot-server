'use client'

import { useMemo } from 'react'
import type React from 'react'

import { nameSchema, shownNames } from '@/components/app-auth/NameFields'
import type { ProfileUser } from '@/components/app-auth/ProfileNameForm'
import { useEditMode } from '@/components/app/EditMode'

import { useClientTranslation } from '@/i18n/client'
import { createApi } from '@/lib/apiClients'
import { apiOrigin } from '@/lib/apiOrigin'
import { editableNames } from '@/lib/names'
import { useVersionedFormState } from '@/lib/submit'

import { z } from 'zod'

/** Changing one's own names, against the version they were read at. */
export function useProfileNames({ user, onSaved }: { user: ProfileUser; onSaved: (user: ProfileUser) => void }) {
  const { t } = useClientTranslation(['auth'])
  const { stop } = useEditMode()
  const shown = editableNames(user)
  const schema = useMemo(() => z.object(nameSchema(t)), [t])
  const { formState, formErrors, handleFormStateEvent, isSubmitting, submit, conflict, takeTheirs, keepMine } =
    useVersionedFormState(
      schema,
      // Optional in the document because a write may leave them out; a read always carries both.
      { first_name: user.first_name ?? '', last_name: user.last_name ?? '', username: user.username ?? '' },
      // So another tab's save is not overwritten.
      { etag: user.etag }
    )
  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    await submit((names, headers) => createApi(apiOrigin()).updateMe(shownNames(names, shown), headers), {
      failure: t('auth:profileDetailsSaveError'),
      // The save's ETag goes with it.
      onSuccess: ({ data }, { etag }) => {
        onSaved({ ...data, etag })
        stop()
      },
    })
  }

  return {
    shown,
    form: { formState, formErrors, handleFormStateEvent },
    handleSubmit,
    isSubmitting,
    conflict: { conflict, takeTheirs, keepMine },
  }
}
