import disclosure from '@/legal/storage.json'
import type { Analytics } from '@/lib/analytics'
import {
  STORAGE_ITEMS,
  storageGroupHints,
  storageGroupLabels,
  storageItems,
  storageKindLabels,
  storageLastsLabels,
  storagePurposeLabels,
  storageServices,
  storageSetByLabels,
} from '@/lib/storageDisclosure'

import { echoKeys } from '../support/translate'
import { describe, expect, it } from 'vitest'

const GOOGLE: Analytics = { tool: 'google', site: 'G-AB12G-3', host: 'https://www.googletagmanager.com' }
const PLAUSIBLE: Analytics = { tool: 'plausible', site: 'example.test', host: 'https://plausible.io' }
const UMAMI: Analytics = { tool: 'umami', site: 'id', host: 'https://gateway.umami.is' }
const ALWAYS = [
  'sessionid',
  'csrftoken',
  'sidebar_state',
  'time_zone',
  'theme',
  'replay-player',
  'pending-act',
  'push-sw.js',
  'game-files',
  'storage-off',
]
const GOOGLES = ['analytics-choice', '_ga', '_ga_AB12G-3']

const names = (disclosed: Parameters<typeof storageItems>[0]) => storageItems(disclosed).map(({ name }) => name)

describe('STORAGE_ITEMS', () => {
  it('is the disclosure list', () => {
    expect(STORAGE_ITEMS).toEqual(disclosure.items)
  })

  it('names every item once', () => {
    const names = STORAGE_ITEMS.map(({ name }) => name)
    expect(new Set(names).size).toBe(names.length)
  })

  it('has a label for everything it says of an item, and no label it never uses', () => {
    const used = (field: 'kind' | 'purpose' | 'setBy' | 'lasts') =>
      [...new Set(STORAGE_ITEMS.map((item) => item[field]))].sort()
    expect(used('kind')).toEqual(Object.keys(storageKindLabels(echoKeys)).sort())
    expect(used('purpose')).toEqual(Object.keys(storagePurposeLabels(echoKeys)).sort())
    expect(used('setBy')).toEqual(Object.keys(storageSetByLabels(echoKeys)).sort())
    expect(used('lasts')).toEqual(Object.keys(storageLastsLabels(echoKeys)).sort())
  })
})

describe('the groups', () => {
  it('have each a name and what it is for, of their own', () => {
    const names = storageGroupLabels(echoKeys)
    const hints = storageGroupHints(echoKeys)
    expect(Object.keys(hints)).toEqual(Object.keys(names))
    expect(new Set([...Object.values(names), ...Object.values(hints)]).size).toBe(6)
    expect([...Object.values(names), ...Object.values(hints)].filter((words) => words === '')).toEqual([])
  })
})

describe('storageItems', () => {
  it('lets a visitor turn off what the site works without, and nothing else', () => {
    expect(STORAGE_ITEMS.filter(({ choice }) => choice).map(({ name, choice }) => [name, choice])).toEqual([
      ['sidebar_state', 'keep'],
      ['time_zone', 'keep'],
      ['theme', 'keep'],
      ['replay-player', 'keep'],
      ['push-sw.js', 'push'],
      ['game-files', 'keep'],
      ['_ga', 'analytics'],
      ['_ga_<id>', 'analytics'],
    ])
  })

  it.each([null, PLAUSIBLE, UMAMI])(
    'lists only what is always there, with nothing or a cookieless tool on',
    (analytics) => {
      expect(names({ analytics })).toEqual(ALWAYS)
    }
  )

  it("adds the choice and Google's cookies, by the names Google gives them, while Google counts", () => {
    expect(names({ analytics: GOOGLE })).toEqual([...ALWAYS, ...GOOGLES])
  })
})

describe('the note of somebody too young', () => {
  it('is listed only while an age is asked', () => {
    const on = names({ analytics: null, minimumAge: true })
    expect(on).toEqual([...ALWAYS.slice(0, 7), 'too-young', 'push-sw.js', 'game-files', 'storage-off'])
  })
})
describe('storageServices', () => {
  it.each([
    [null, false, []],
    [null, true, [['Sentry', 'legal:serviceSentSentry']]],
    [PLAUSIBLE, false, [['Plausible', 'legal:serviceSentPlausible']]],
    [UMAMI, false, [['Umami', 'legal:serviceSentUmami']]],
    [
      GOOGLE,
      true,
      [
        ['Sentry', 'legal:serviceSentSentry'],
        ['Google Analytics', 'legal:serviceSentGoogle'],
      ],
    ],
  ])('names each service that is on: %o, Sentry %s', (analytics, sentry, expected) => {
    expect(storageServices(echoKeys, { analytics, sentry }).map(({ name, sent }) => [name, sent])).toEqual(expected)
  })
})

describe('labels', () => {
  it('reach for each kind, purpose, setter and time by its own key', () => {
    expect(storageKindLabels(echoKeys)).toEqual({
      cookie: 'legal:storageKindCookie',
      localStorage: 'legal:storageKindLocalStorage',
      sessionStorage: 'legal:storageKindSessionStorage',
      serviceWorker: 'legal:storageKindServiceWorker',
      cacheStorage: 'legal:storageKindCacheStorage',
    })
    expect(storagePurposeLabels(echoKeys)).toEqual({
      session: 'legal:storagePurposeSession',
      csrf: 'legal:storagePurposeCsrf',
      sidebar: 'legal:storagePurposeSidebar',
      timeZone: 'legal:storagePurposeTimeZone',
      theme: 'legal:storagePurposeTheme',
      replayPlayer: 'legal:storagePurposeReplayPlayer',
      pendingAct: 'legal:storagePurposePendingAct',
      tooYoung: 'legal:storagePurposeTooYoung',
      push: 'legal:storagePurposePush',
      gameFiles: 'legal:storagePurposeGameFiles',
      storageOff: 'legal:storagePurposeStorageOff',
      analyticsChoice: 'legal:storagePurposeAnalyticsChoice',
      gaVisitor: 'legal:storagePurposeGaVisitor',
      gaVisit: 'legal:storagePurposeGaVisit',
    })
    expect(storageSetByLabels(echoKeys)).toEqual({
      site: 'legal:storageSetBySite',
      google: 'legal:storageSetByGoogle',
    })
    expect(storageLastsLabels(echoKeys)).toEqual({
      session: 'legal:storageLastsSession',
      year: 'legal:storageLastsYear',
      week: 'legal:storageLastsWeek',
      day: 'legal:storageLastsDay',
      tab: 'legal:storageLastsTab',
      cleared: 'legal:storageLastsCleared',
      askedAgain: 'legal:storageLastsAskedAgain',
      sixMonths: 'legal:storageLastsSixMonths',
    })
  })
})
