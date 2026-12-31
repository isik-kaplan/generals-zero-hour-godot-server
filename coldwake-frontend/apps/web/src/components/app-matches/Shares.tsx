import type React from 'react'

import { ListTable } from '@/components/app/ListTable'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/base/table'

export type Share = { key: string; label: React.ReactNode; count: number; more?: React.ReactNode }

const percent = (part: number, whole: number) => `${Math.round((100 * part) / whole)}%`

/** How something is shared out: a table whose every row also draws its share as a bar. */
export function Shares({
  of,
  counted,
  share,
  more,
  rows,
  empty,
}: {
  /** The columns' headings: what is shared out, how it is counted, its share, and one more. */
  of: string
  counted: string
  share: string
  more?: string
  rows: Share[]
  empty: string
}) {
  const whole = rows.reduce((sum, { count }) => sum + count, 0) || 1
  return (
    <ListTable rows={rows.length} empty={empty}>
      <TableHeader>
        <TableRow>
          <TableHead>{of}</TableHead>
          <TableHead className="text-right">{counted}</TableHead>
          <TableHead className="w-1/3 max-[22rem]:hidden">{share}</TableHead>
          {more && <TableHead className="text-right">{more}</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ key, label, count, more: rest }) => (
          <TableRow key={key}>
            <TableCell>{label}</TableCell>
            <TableCell className="text-right tabular-nums">{count}</TableCell>
            <TableCell className="max-[22rem]:hidden">
              <span className="flex items-center gap-2">
                <span aria-hidden className="h-2.5 grow bg-muted">
                  <span className="block h-full bg-foreground/60" style={{ width: percent(count, whole) }} />
                </span>
                <span className="w-9 text-right text-xs tabular-nums">{percent(count, whole)}</span>
              </span>
            </TableCell>
            {more && <TableCell className="text-right tabular-nums">{rest}</TableCell>}
          </TableRow>
        ))}
      </TableBody>
    </ListTable>
  )
}
