import './globals.css'

import type { Metadata } from 'next'
import { headers } from 'next/headers'

import type React from 'react'

import { AgeBanner } from '@/components/app-auth/AgeBanner'
import { RefusedEmailBanner } from '@/components/app-auth/RefusedEmailBanner'
import { SecondFactorBanner } from '@/components/app-auth/SecondFactorBanner'
import { AgreementGate } from '@/components/app-legal/AgreementGate'
import { CookieCard } from '@/components/app-legal/CookieCard'
import { SiteAnalytics } from '@/components/app-legal/SiteAnalytics'
import { SiteFooter } from '@/components/app-legal/SiteFooter'
import { ForgottenTheme } from '@/components/app/ForgottenTheme'
import { SurfaceSync } from '@/components/app/SurfaceSync'
import { Toaster } from '@/components/base/sonner'
import { TooltipProvider } from '@/components/base/tooltip'

import { barlow, geist } from '@/app/fonts'
import MonkeyPatches from '@/app/monkeypatches'
import { PublicConfigScript } from '@/config/public'
import { LanguageProvider } from '@/lib/LanguageContext'
import { SessionProvider } from '@/lib/SessionContext'
import { TimeZoneProvider } from '@/lib/TimeZoneContext'
import { mfaIsOn } from '@/lib/access'
import { DUE_NOW } from '@/lib/age'
import { analytics } from '@/lib/analytics'
import { type BrandTheme, brandThemeCss } from '@/lib/brandTheme'
import { getSession, getSessionState } from '@/lib/getSession'
import { isAdminHost } from '@/lib/hosts'
import { lastTimeZone } from '@/lib/lastTimeZone'
import { legalDocuments } from '@/lib/legalDocumentList'
import { legalDocumentsAreOn } from '@/lib/legalDocuments'
import { wearsTheShellsLook } from '@/lib/shellSurface'
import { storageItems } from '@/lib/storageDisclosure'
import { PATH_HEADER } from '@/lib/tooManyRequests'

import brand from '@coldwake-server/brand/brand.json'
import theme from '@coldwake-server/brand/theme.json'

import { ThemeProvider } from 'next-themes'

export const metadata: Metadata = {
  title: brand.name,
  description:
    'Accounts, match results and the match server of Coldwake, an unofficial GPL engine for a classic strategy game.',
}

const THEME_CSS = brandThemeCss(theme as BrandTheme)

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession()
  const { language, offeredLanguages } = await getSessionState()
  // The admin wears its own look (globals.css), and its shell fills the screen, so no footer under it.
  const requestHeaders = await headers()
  const admin = isAdminHost(requestHeaders.get('host'))
  // The profile's shell wears the admin's look too; the path is the proxy's, which every page request carries.
  const shell = wearsTheShellsLook((requestHeaders.get(PATH_HEADER) ?? '').split('?')[0])
  // Nobody is counted on the admin.
  const counting = admin ? null : analytics()
  // After the birth date, never on the admin.
  const agrees = legalDocumentsAreOn() && !admin && session !== null && session.user.age_due !== DUE_NOW

  // Only what there is to choose: what the site needs is listed on the storage page.
  const choosable = storageItems({
    analytics: counting,
  }).filter(({ choice }) => choice)

  const page = (
    <TooltipProvider>
      <SiteAnalytics analytics={counting} />
      {/* First on the page, so it is reached first by keyboard. */}
      {!admin && <CookieCard items={choosable} asks={counting?.tool === 'google'} />}
      {session?.user.email_refused && !admin && <RefusedEmailBanner email={session.user.email} />}
      {agrees ? (
        <AgreementGate key={session.user.id}>{children}</AgreementGate>
      ) : (
        <div className="flex flex-1 flex-col">{children}</div>
      )}
      {!admin && <SiteFooter documents={await legalDocuments()} asksConsent={counting?.tool === 'google'} />}
      {session?.user.age_due && <AgeBanner due={session.user.age_due} />}
      {session && !session.user.age_due && mfaIsOn() && <SecondFactorBanner />}
      <Toaster />
    </TooltipProvider>
  )

  return (
    <html
      lang={language}
      data-surface={admin || shell ? 'admin' : undefined}
      className={`${geist.variable} ${barlow.variable}`}
      suppressHydrationWarning
    >
      <head>
        <MonkeyPatches />
        {THEME_CSS && <style dangerouslySetInnerHTML={{ __html: THEME_CSS }} />}
      </head>
      {/* A column, so a page's flex-1 fills the screen above the footer. */}
      <body className="flex min-h-svh flex-col">
        <SurfaceSync admin={admin} />
        <PublicConfigScript />
        <ThemeProvider attribute="data-theme" defaultTheme="system" enableSystem>
          <ForgottenTheme />
          <SessionProvider session={session}>
            <LanguageProvider language={language} offered={offeredLanguages}>
              <TimeZoneProvider last={await lastTimeZone()}>{page}</TimeZoneProvider>
            </LanguageProvider>
          </SessionProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
