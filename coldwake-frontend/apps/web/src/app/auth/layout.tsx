import Link from 'next/link'

import type React from 'react'

import { AuthCenteredLayout } from '@/components/app-auth/AuthCard'
import { SceneArt } from '@/components/app/SceneArt'

import { serverConfig } from '@/config/server'
import { sUseTranslation } from '@/i18n'

import brand from '@coldwake-server/brand/brand.json'

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { t } = await sUseTranslation(['matches'])
  return (
    <div className="relative isolate flex w-full flex-1 flex-col overflow-hidden">
      <SceneArt pictures={['scenes/soldier']} at="50% 20%" pixels="hero" className="absolute inset-0 -z-20" />
      {/* Dark in both themes, as the pictures are; the card before it keeps the theme. */}
      <div className="dusk absolute inset-0 -z-10 bg-canvas/55" />
      {/* Fetched ahead while signed out, the admin's front page would be this one again, and stay it after signing in. */}
      <Link
        href="/"
        prefetch={false}
        className="dusk w-fit px-6 pt-5 font-heading text-2xl font-semibold text-foreground"
      >
        {brand.name}
      </Link>
      <AuthCenteredLayout>{children}</AuthCenteredLayout>
      {serverConfig().GAME_PICTURES && (
        <p className="dusk px-6 pb-4 text-center text-xs text-foreground">{t('matches:gamePictures')}</p>
      )}
    </div>
  )
}
