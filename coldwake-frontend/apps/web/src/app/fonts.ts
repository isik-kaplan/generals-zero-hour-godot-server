import { Barlow_Condensed, Geist } from 'next/font/google'

// Read by the Next compiler at build, not executed, so tests stand in for the module; excluded from coverage and
// mutation for that.
export const geist = Geist({ variable: '--font-geist', subsets: ['latin'] })

export const barlow = Barlow_Condensed({
  variable: '--font-barlow',
  subsets: ['latin'],
  weight: ['600', '700'],
})
