import type React from 'react'

import { ListTable } from '@/components/app/ListTable'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/base/table'

import type { Translate } from '@/i18n/config'

import type { ApiType } from '@coldwake-server/api'

import { FactionArt } from './FactionArt'
import { SideMark } from './SideMark'

type Record = { key: string; name: React.ReactNode; rating?: number; won: number; lost: number }

function RecordTable({
  rows,
  first,
  empty,
  t,
}: {
  rows: Record[]
  first: string
  empty: React.ReactNode
  t: Translate
}) {
  const rated = rows.some((row) => row.rating !== undefined)
  return (
    <ListTable rows={rows.length} empty={empty}>
      <TableHeader>
        <TableRow>
          <TableHead>{first}</TableHead>
          {rated && <TableHead>{t('matches:columnRating')}</TableHead>}
          <TableHead>{t('matches:columnWins')}</TableHead>
          <TableHead className="max-sm:hidden">{t('matches:columnLosses')}</TableHead>
          <TableHead>{t('matches:columnWinRate')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="tabular-nums">
        {rows.map(({ key, name, rating, won, lost }) => (
          <TableRow key={key}>
            <TableCell>{name}</TableCell>
            {rated && <TableCell>{rating}</TableCell>}
            <TableCell>{won}</TableCell>
            <TableCell className="max-sm:hidden">{lost}</TableCell>
            <TableCell>{Math.round((100 * won) / (won + lost))}%</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </ListTable>
  )
}

/** The ratings of a player who has some: overall first, then each season, the newest first. */
export function RatingTable({ ratings, t }: { ratings: ApiType<'Rating'>[]; t: Translate }) {
  const [overall, seasons] = [ratings.filter((each) => !each.season), ratings.filter((each) => each.season)]
  seasons.sort((a, b) => b.season.localeCompare(a.season))
  const rows = [...overall, ...seasons].map((each) => ({
    key: each.id,
    name: each.season || t('matches:leaderboardOverall'),
    rating: each.points,
    won: each.wins,
    lost: each.losses,
  }))
  return <RecordTable rows={rows} first={t('matches:leaderboardSeasons')} empty={null} t={t} />
}

/** How a player did with each faction, the most played first. */
export function FactionTable({ factions, t }: { factions: ApiType<'FactionRecord'>[]; t: Translate }) {
  const rows = factions.map(({ faction, played, won }) => ({
    key: faction,
    name: (
      <span className="flex items-center gap-3">
        <FactionArt faction={faction} className="size-9" />
        <SideMark faction={faction} />
      </span>
    ),
    won,
    lost: played - won,
  }))
  return <RecordTable rows={rows} first={t('matches:columnFaction')} empty={t('matches:playerNoFactions')} t={t} />
}
