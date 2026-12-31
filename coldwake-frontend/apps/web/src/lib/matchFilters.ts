import { type Asked, type FilterSpec, filtersFor, pagedQueryFrom } from '@/components/app/Filters/filterSpec'

import type { Translate } from '@/i18n/config'

import type { ApiQuery, ApiType } from '@coldwake-server/api'

import { formatName } from './matches'

export type MatchesQuery = NonNullable<ApiQuery<'/v0/matches/'>>

/** What there is to choose from: only formats and maps somebody has played. */
export type Played = { formats: ApiType<'FormatCount'>[]; maps: ApiType<'PlayedMap'>[] }

const filters = filtersFor<MatchesQuery>()

/** What a list of matches is narrowed by, in the order somebody would. Those by player and by day have controls of
 *  their own; without formats or maps to choose from there is no filter for them. Of one player's matches, `own` words the results as theirs. */
export function matchFilters(
  t: Translate,
  { formats = [], maps = [] }: Partial<Played>,
  own = false
): FilterSpec<MatchesQuery>[] {
  const anyLabel = t('matches:filterAny')
  const counted = (name: string, matches: number) => t('matches:filterCounted', { name, matches })
  const results = own
    ? [
        { value: 'won' as const, label: t('matches:won') },
        { value: 'lost' as const, label: t('matches:lost') },
      ]
    : [{ value: 'decided' as const, label: t('matches:filterDecided') }]
  return [
    ...(formats.length > 0
      ? [
          filters.many({
            name: 'formats',
            label: t('matches:columnFormat'),
            anyLabel,
            options: formats.map(({ format, matches }) => ({
              value: format,
              label: counted(formatName(format, t), matches),
            })),
          }),
        ]
      : []),
    ...(maps.length > 0
      ? [
          filters.many({
            name: 'map',
            label: t('matches:columnMap'),
            anyLabel,
            options: maps.map(({ key, name, matches }) => ({
              value: key,
              label: counted(
                name.replace(/(^|\s)[a-z]/g, (first) => first.toUpperCase()),
                matches
              ),
            })),
          }),
        ]
      : []),
    filters.one({
      name: 'side',
      label: t('matches:columnSide'),
      anyLabel,
      options: [
        { value: 'usa', label: 'USA' },
        { value: 'china', label: 'China' },
        { value: 'gla', label: 'GLA' },
      ],
    }),
    filters.boolean({
      name: 'watchable',
      label: t('matches:filterReplay'),
      anyLabel,
      yes: t('matches:filterYes'),
      no: t('matches:filterNo'),
    }),
    filters.one({
      name: 'result',
      label: t('matches:columnResult'),
      anyLabel,
      options: [
        ...results,
        { value: 'undecided', label: t('matches:noWinner') },
        { value: 'disputed', label: t('matches:disputed') },
      ],
    }),
    filters.one({
      name: 'length',
      label: t('matches:columnLength'),
      anyLabel,
      options: [
        { value: 'under_10', label: t('matches:length_under_10') },
        { value: 'from_10', label: t('matches:length_from_10') },
        { value: 'from_20', label: t('matches:length_from_20') },
        { value: 'from_40', label: t('matches:length_from_40') },
      ],
    }),
    filters.boolean({
      name: 'quick',
      label: t('matches:quickMatch'),
      anyLabel,
      yes: t('matches:filterYes'),
      no: t('matches:filterNo'),
    }),
    filters.boolean({
      name: 'with_computers',
      label: t('matches:filterComputers'),
      anyLabel,
      yes: t('matches:filterWithComputers'),
      no: t('matches:filterPeopleOnly'),
    }),
  ]
}

// Read from the address like the others, but shown in controls of their own.
const apart = [filters.date({ name: 'happened_from', label: '' }), filters.date({ name: 'happened_until', label: '' })]

const ID = /^[0-9a-f-]{36}$/i
const MOST_PLAYERS = 8

/** The players the address asks for. */
export function playersAsked(asked: Asked): string[] {
  return [asked.player ?? []]
    .flat()
    .filter((id) => ID.test(id))
    .slice(0, MOST_PLAYERS)
}

/** What to ask the API for: the page the address names, narrowed as it says. */
export function matchesQuery(specs: FilterSpec<MatchesQuery>[], asked: Asked): MatchesQuery {
  const player = playersAsked(asked)
  return {
    ...pagedQueryFrom([...specs, ...apart], asked),
    ...(player.length > 0 && { player }),
    ...(player.length > 1 && asked.player_match === 'all' && { player_match: 'all' }),
  }
}
