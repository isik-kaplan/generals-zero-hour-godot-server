import Link from 'next/link'

import type React from 'react'

import { ChartColumn, Download, House, Map as MapIcon, Swords, Trophy, User } from 'lucide-react'

import { SiteFooter } from '@/components/app-legal/SiteFooter'
import { DashboardShell } from '@/components/app/DashboardShell'
import { Button } from '@/components/base/button'

import { serverConfig } from '@/config/server'
import { sUseTranslation } from '@/i18n'
import { analytics } from '@/lib/analytics'
import { getSession } from '@/lib/getSession'
import { legalDocuments } from '@/lib/legalDocumentList'
import { DOWNLOAD_PAGE } from '@/lib/matches'
import { sidebarFoldedHere, sidebarOpenHere } from '@/lib/sidebarState'
import { signupOpen } from '@/lib/signupOpen'

import brand from '@coldwake-server/brand/brand.json'

/** The public pages, in the admin's and the profile's own frame, as wide as the window. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession()
  const [{ t }, open] = await Promise.all([sUseTranslation(['auth', 'matches']), !session && signupOpen()])
  return (
    <DashboardShell
      brandName={brand.name}
      navItems={[
        { href: '/', label: t('matches:navHome'), icon: <House /> },
        { href: '/matches', label: t('matches:navMatches'), icon: <Swords /> },
        { href: '/leaderboard', label: t('matches:leaderboardTitle'), icon: <Trophy /> },
        { href: '/maps', label: t('matches:navMaps'), icon: <MapIcon /> },
        { href: '/statistics', label: t('matches:navStatistics'), icon: <ChartColumn /> },
      ]}
      settings={session ? { href: '/profile', label: t('matches:navProfile'), icon: <User /> } : undefined}
      app={{ href: DOWNLOAD_PAGE, label: t('matches:navDownload'), icon: <Download /> }}
      profileHref="/profile"
      userName={session?.user.display}
      guest={
        !session && (
          <>
            <Button size="sm" variant="outline" render={<Link href="/auth/login" />}>
              {t('auth:loginLink')}
            </Button>
            {open && (
              <Button size="sm" className="max-sm:hidden" render={<Link href="/auth/signup" />}>
                {t('auth:signupLink')}
              </Button>
            )}
          </>
        )
      }
      wide
      labels={{
        navigation: t('matches:navSite'),
        toggleSidebar: t('matches:navToggle'),
        account: t('auth:adminAccount'),
      }}
      sidebarOpen={await sidebarOpenHere()}
      sidebarFolded={await sidebarFoldedHere()}
    >
      {children}
      {serverConfig().GAME_PICTURES && (
        <p className="px-6 pb-4 text-center text-xs text-muted-foreground">{t('matches:gamePictures')}</p>
      )}
      <SiteFooter inside documents={await legalDocuments()} asksConsent={analytics()?.tool === 'google'} />
    </DashboardShell>
  )
}
