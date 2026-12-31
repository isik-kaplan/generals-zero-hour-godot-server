import Link from 'next/link'

import { ListTable } from '@/components/app/ListTable'
import { When } from '@/components/app/When'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/base/table'

import type { Translate } from '@/i18n/config'
import { cn } from '@/lib/utils'

import type { ApiType } from '@coldwake-server/api'

const PODIUM = 3

/** Players by rating, `before` of them on the pages in front of this one. On a phone only what fits. */
export function Leaderboard({ ratings, before, t }: { ratings: ApiType<'Rating'>[]; before: number; t: Translate }) {
  return (
    <ListTable rows={ratings.length} empty={t('matches:leaderboardEmpty')}>
      <TableHeader>
        <TableRow>
          <TableHead className="w-16 max-sm:w-10">{t('matches:columnRank')}</TableHead>
          <TableHead>{t('matches:columnPlayer')}</TableHead>
          <TableHead className="text-right">{t('matches:columnRating')}</TableHead>
          <TableHead className="text-right max-md:hidden">{t('matches:columnMatchesPlayed')}</TableHead>
          <TableHead className="text-right max-sm:hidden">{t('matches:columnWins')}</TableHead>
          <TableHead className="text-right max-sm:hidden">{t('matches:columnLosses')}</TableHead>
          <TableHead className="text-right md:w-1/5 md:text-left">{t('matches:columnWinRate')}</TableHead>
          <TableHead className="text-right max-lg:hidden">{t('matches:columnLast')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="text-sm tabular-nums">
        {ratings.map((rating, index) => {
          const place = before + index + 1
          const played = rating.wins + rating.losses
          const share = `${played ? Math.round((100 * rating.wins) / played) : 0}%`
          return (
            <TableRow key={rating.id} className="h-14">
              <TableCell
                className={cn(
                  'font-heading leading-none font-bold',
                  place > PODIUM ? 'text-xl text-muted-foreground' : 'text-3xl'
                )}
              >
                {place}
              </TableCell>
              <TableCell>
                <Link href={`/players/${rating.user}`} className="font-semibold underline-offset-4 hover:underline">
                  {rating.username}
                </Link>
              </TableCell>
              <TableCell className="text-right font-heading text-2xl leading-none font-bold">{rating.points}</TableCell>
              <TableCell className="text-right max-md:hidden">{played}</TableCell>
              <TableCell className="text-right max-sm:hidden">{rating.wins}</TableCell>
              <TableCell className="text-right max-sm:hidden">{rating.losses}</TableCell>
              <TableCell>
                <span className="flex items-center justify-end gap-3">
                  <span aria-hidden className="h-2 grow bg-muted max-md:hidden">
                    <span className="block h-full bg-foreground/60" style={{ width: share }} />
                  </span>
                  <span className="w-10 text-right">{share}</span>
                </span>
              </TableCell>
              <TableCell className="text-right text-muted-foreground max-lg:hidden">
                <When at={rating.updated_at} as="date" />
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </ListTable>
  )
}
