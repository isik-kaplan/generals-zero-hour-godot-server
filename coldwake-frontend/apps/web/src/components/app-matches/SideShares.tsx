import type { Translate } from '@/i18n/config'

import type { ApiType } from '@coldwake-server/api'

import { FactionArt } from './FactionArt'
import { Shares } from './Shares'
import { SideMark } from './SideMark'

/** Fewer matches than this say nothing about who wins. */
export const LEAST_FOR_A_RATE = 10

export const SIDE_NAMES = { usa: 'USA', china: 'China', gla: 'GLA' }

type Row = ApiType<'SideRecord'> | ApiType<'FactionRecord'>

/** How often each side, or each general, was played, and how often it won. */
export function SideShares({ rows, of, t }: { rows: Row[]; of: string; t: Translate }) {
  return (
    <Shares
      of={of}
      counted={t('matches:columnMatches')}
      share={t('matches:share')}
      more={t('matches:winRate')}
      empty={t('matches:playerNoFactions')}
      rows={rows.map((row) => {
        const name = 'side' in row ? SIDE_NAMES[row.side] : row.faction
        return {
          key: name,
          label: (
            <span className="flex items-center gap-3">
              <FactionArt faction={name} className="size-9" />
              <SideMark faction={name} />
            </span>
          ),
          count: row.played,
          more:
            row.played < LEAST_FOR_A_RATE ? (
              <span className="text-muted-foreground">–</span>
            ) : (
              `${Math.round((100 * row.won) / row.played)}%`
            ),
        }
      })}
    />
  )
}
