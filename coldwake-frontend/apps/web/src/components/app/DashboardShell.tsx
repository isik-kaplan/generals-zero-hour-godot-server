'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import type React from 'react'

import { ArrowLeft } from 'lucide-react'

import { SessionWatcher } from '@/components/app/SessionWatcher'
import { TopBar } from '@/components/app/TopBar'
import {
  Sidebar,
  SidebarContent,
  SidebarFoldingGroup,
  SidebarFooter,
  SidebarGroup,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from '@/components/base/sidebar'

import { type NavItem, litHref, navGroups } from '@/lib/navGroups'
import { cn } from '@/lib/utils'

export type DashboardNavItem = NavItem

export type DashboardShellProps = {
  brandName: string
  segment?: string
  navItems: DashboardNavItem[]
  // Kept in the sidebar's footer, apart from the sections.
  settings?: DashboardNavItem
  // Where the sidebar's foot leads back to: for the admin, the app, which is another host, so a plain link.
  app: { href: string; label: string; icon?: React.ReactNode }
  // Where the avatar leads: the person's profile.
  profileHref: string
  // Signed out there is none, and `guest` holds the ways in.
  userName?: string
  guest?: React.ReactNode
  // Pages that use the whole width, and keep their own distance from its edges.
  wide?: boolean
  labels: { navigation: string; toggleSidebar: string; account: string }
  sidebarOpen: boolean
  // The groups left folded, by name.
  sidebarFolded?: readonly string[]
  children: React.ReactNode
}

/** Entries under their group's title, which folds them, or with none on their own. */
function Group({ name, lit, children }: { name: string | undefined; lit: boolean; children: React.ReactNode }) {
  if (name)
    return (
      <SidebarFoldingGroup name={name} lit={lit}>
        {children}
      </SidebarFoldingGroup>
    )
  return (
    <SidebarGroup>
      <SidebarMenu>{children}</SidebarMenu>
    </SidebarGroup>
  )
}

/** The dashboard shell: a top bar over a collapsible sidebar and the page. The admin sits in it; the profile
 *  and the public site stand in it too. */
export function DashboardShell({
  brandName,
  segment,
  navItems,
  settings,
  app,
  profileHref,
  userName,
  guest,
  wide = false,
  labels,
  sidebarOpen,
  sidebarFolded,
  children,
}: DashboardShellProps) {
  const pathname = usePathname()
  const lit = litHref(
    pathname,
    (settings ? [...navItems, settings] : navItems).map((item) => item.href)
  )

  return (
    // Around the top bar too: its trigger needs the sidebar's context.
    <SidebarProvider defaultOpen={sidebarOpen} defaultFolded={sidebarFolded} className="h-svh flex-col">
      {userName && <SessionWatcher />}
      <TopBar
        brandName={brandName}
        segment={segment}
        profileHref={profileHref}
        userName={userName}
        guest={guest}
        home={wide}
        accountLabel={labels.account}
        // A narrow screen only, where the sidebar is a drawer with no edge to grab.
        leading={<SidebarTrigger label={labels.toggleSidebar} className="md:hidden" />}
      />
      {/* The transform makes this the fixed sidebar's containing block, so it starts below the top bar. */}
      <div className="relative flex min-h-0 flex-1 [transform:translateZ(0)]">
        <Sidebar label={labels.navigation} className="h-full">
          <SidebarRail label={labels.toggleSidebar} />
          <SidebarContent>
            <nav aria-label={labels.navigation}>
              {navGroups(navItems).map(({ name, items }) => (
                <Group key={name ?? ''} name={name} lit={items.some(({ href }) => href === lit)}>
                  {items.map((item) => (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={item.href === lit}
                        render={
                          <Link href={item.href} aria-current={item.href === lit ? 'page' : undefined}>
                            {item.icon}
                            <span>{item.label}</span>
                          </Link>
                        }
                      />
                    </SidebarMenuItem>
                  ))}
                </Group>
              ))}
            </nav>
          </SidebarContent>
          <SidebarFooter>
            <SidebarMenu>
              {settings && (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={settings.href === lit}
                    render={
                      <Link href={settings.href} aria-current={settings.href === lit ? 'page' : undefined}>
                        {settings.icon}
                        <span>{settings.label}</span>
                      </Link>
                    }
                  />
                </SidebarMenuItem>
              )}
              <SidebarMenuItem>
                <SidebarMenuButton
                  render={
                    <a href={app.href}>
                      {app.icon ?? <ArrowLeft />}
                      <span>{app.label}</span>
                    </a>
                  }
                />
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>
        <SidebarInset className={cn('min-h-0 overflow-y-auto', wide && 'worn')}>
          {wide ? (
            children
          ) : (
            <div className="mx-auto flex w-full max-w-[90rem] flex-1 flex-col gap-4 px-4 pt-6 pb-16 md:px-10">
              {children}
            </div>
          )}
        </SidebarInset>
      </div>
    </SidebarProvider>
  )
}
