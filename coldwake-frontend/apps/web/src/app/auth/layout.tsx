import Link from 'next/link'

import type React from 'react'

import { AuthCenteredLayout } from '@/components/app-auth/AuthCard'
import { Units } from '@/components/app/Units'

import brand from '@coldwake-server/brand/brand.json'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex w-full flex-1 flex-col overflow-hidden">
      {/* Fetched ahead while signed out, the admin's front page would be this one again, and stay it after signing in. */}
      <Link href="/" prefetch={false} className="w-fit px-6 pt-5 font-heading text-xl font-semibold text-foreground">
        {brand.name}
      </Link>
      <AuthCenteredLayout>{children}</AuthCenteredLayout>
      <Units
        units={['humvee', 'tank_light', 'tank_battle', 'tank_heavy']}
        className="justify-center overflow-hidden border-b border-border max-md:hidden"
      />
    </div>
  )
}
