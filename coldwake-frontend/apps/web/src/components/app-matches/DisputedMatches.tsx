import Link from 'next/link'

import { ListTable } from '@/components/app/ListTable'
import { TablePanel } from '@/components/app/TablePanel'
import { When } from '@/components/app/When'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/base/table'

import type { Translate } from '@/i18n/config'
import { matchLength } from '@/lib/matches'

import type { ApiType } from '@coldwake-server/api'

type Disputed = ApiType<'DisputedMatch'>
type Report = Disputed['reports'][number]

/** A row for what each game claimed of a disputed match, beside the match and what they differ in. */
export function DisputedMatches({ matches, site, t }: { matches: Disputed[]; site: string; t: Translate }) {
  const differed: Record<Disputed['differs'][number], string> = {
    map: t('matches:columnMap'),
    rules: t('matches:rules'),
    winning_team: t('matches:disputesWinner'),
    quick: t('matches:quickMatch'),
    players: t('matches:columnPlayers'),
    checksum: t('matches:disputesChecksum'),
  }

  return (
    <TablePanel title={t('matches:disputesClaims')}>
      <ListTable rows={matches.length} empty={t('matches:disputesEmpty')}>
        <TableHeader>
          <TableRow>
            <TableHead>{t('matches:columnMatch')}</TableHead>
            <TableHead>{t('matches:columnPlayer')}</TableHead>
            <TableHead>{t('matches:disputesWinner')}</TableHead>
            <TableHead>{t('matches:columnLength')}</TableHead>
            <TableHead>{t('matches:disputesDecided')}</TableHead>
            <TableHead>{t('matches:disputesChecksum')}</TableHead>
            <TableHead>{t('matches:columnMap')}</TableHead>
            <TableHead>{t('matches:rules')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="tabular-nums">
          {matches.map((match) =>
            match.reports.map((report, index) => (
              <TableRow key={report.id} className="align-top">
                {index === 0 && (
                  <TableCell rowSpan={match.reports.length} className="whitespace-normal">
                    <Link href={`${site}/matches/${match.id}`} className="font-semibold underline underline-offset-4">
                      <When at={match.created_at} />
                    </Link>
                    <br />
                    {t('matches:disputesDiffer', { what: match.differs.map((each) => differed[each]).join(', ') })}
                  </TableCell>
                )}
                <Claim report={report} t={t} />
              </TableRow>
            ))
          )}
        </TableBody>
      </ListTable>
    </TablePanel>
  )
}

function Claim({ report, t }: { report: Report; t: Translate }) {
  const { winning_team: team, decided_turn: decided } = report
  return (
    <>
      <TableCell>{report.username}</TableCell>
      <TableCell>{team === null ? t('matches:noWinner') : t('matches:disputesTeam', { team })}</TableCell>
      <TableCell>{matchLength(report.turns)}</TableCell>
      <TableCell>{decided === null ? '–' : matchLength(decided)}</TableCell>
      <TableCell className="font-mono">{report.checksum.toString(16).padStart(8, '0')}</TableCell>
      <TableCell>{report.map}</TableCell>
      <TableCell className="whitespace-normal">{report.rules}</TableCell>
    </>
  )
}
