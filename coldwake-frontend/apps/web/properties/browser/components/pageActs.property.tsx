import { type Page, listing } from '@/components/app-admin/pages/listing'
import { rowsOf } from '@/components/app-admin/pages/resource'

import type { Translate } from '@/i18n/config'
import { usePageAct } from '@/lib/usePageAct'

import { freshDom } from '../../support/dom'
import { navigation } from '../../support/requests'
import { test } from '@fast-check/vitest'
import { act, render, renderHook, screen } from '@testing-library/react'
import fc from 'fast-check'
import { expect, vi } from 'vitest'

test.prop([fc.stringMatching(/^[a-z]{1,8}$/), fc.boolean()])(
  'an act done leads to a page of this site by the router, and to another site by the address',
  async (name, here) => {
    freshDom()
    navigation.push.mockClear()
    const { location } = window
    Object.defineProperty(window, 'location', { value: { href: '', origin: location.origin }, writable: true })
    const to = here ? `/${name}` : `https://${name}.test/`
    const call = async () => ({ data: { id: 'n1' }, response: new Response('{}') })
    const { result } = renderHook(() =>
      usePageAct('things:do', call, { said: () => ({ failed: 'It failed.' }), next: () => to })
    )
    await act(() => result.current.run(undefined))
    const went = window.location.href
    Object.defineProperty(window, 'location', { value: location, writable: true })
    expect([navigation.push.mock.calls.length, went]).toEqual(here ? [1, ''] : [0, to])
  }
)

test.prop([fc.uniqueArray(fc.stringMatching(/^[a-z]{2,8}$/), { maxLength: 4 })])(
  'a listing nothing narrows shows every row there is',
  async (names) => {
    freshDom()
    const results = names.map((name, id) => ({ id: String(id), name }))
    const page = {
      api: { groups: vi.fn(async () => ({ data: { results, total_pages: 1 } })) },
      me: {},
      t: ((key: string) => key) as unknown as Translate,
      language: 'en',
      asked: {},
      more: undefined,
    } as unknown as Page<undefined>
    const groups = rowsOf({ list: 'groups', words: () => ({ title: 'Groups', empty: 'None yet.' }) })
    const { body } = await listing(groups, page, { fields: (show) => [show.text('name', 'Name')] })
    render(body)
    for (const name of names) expect(screen.getAllByText(name).length).toBeGreaterThan(0)
    expect(screen.queryByText('None yet.') === null).toBe(names.length > 0)
  }
)
