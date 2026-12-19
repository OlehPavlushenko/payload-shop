// The orders list's filters (collections/Orders/listQuery) and saved views' address part (lib/admin/viewQuery): only
// known values pass, «Прямий захід» also holds orders without a channel, «Період» starts at midnight in Kyiv, the
// filters join the tab and search, and a view's query is the same text whatever the order of the address. Vitest.
import { describe, expect, it } from 'vitest'

import {
  filterWhere,
  findTab,
  orderWhere,
  periodStart,
  readOrderFilters,
} from '@/collections/Orders/listQuery'
import { viewQuery } from '@/lib/admin/viewQuery'

const from = (o: Record<string, string>) => (k: string) => o[k] ?? null

describe('order filters', () => {
  it('keeps only the values the row offers', () => {
    expect(
      readOrderFilters(
        from({ carrier: 'np', pay: 'cod', channel: 'nope', period: 'year', x: '1' }),
      ),
    ).toEqual({ carrier: 'np', pay: 'cod' })
  })

  it('turns the choices into one condition', () => {
    expect(filterWhere({})).toBeNull()
    expect(filterWhere({ carrier: 'np', pay: 'card' })).toEqual({
      and: [{ 'delivery.carrier': { equals: 'np' } }, { 'payment.type': { equals: 'card' } }],
    })
  })

  it('counts an order without a channel as «Прямий захід»', () => {
    expect(filterWhere({ channel: 'direct' })).toEqual({
      and: [
        {
          or: [{ 'source.channel': { equals: 'direct' } }, { 'source.channel': { exists: false } }],
        },
      ],
    })
  })

  it('starts a period at midnight in Kyiv', () => {
    // 19 Dec 2026, 01:30 in Kyiv (winter, +02:00) = 18 Dec 23:30 UTC: «today» is already the 19th
    const now = Date.parse('2026-12-18T23:30:00Z')
    expect(periodStart('today', now)?.toISOString()).toBe('2026-12-18T22:00:00.000Z')
    expect(periodStart('7d', now)?.toISOString()).toBe('2026-12-12T22:00:00.000Z')
    // Summer, +03:00
    expect(periodStart('today', Date.parse('2026-07-10T12:00:00Z'))?.toISOString()).toBe(
      '2026-07-09T21:00:00.000Z',
    )
    // Over the spring clock change (29 Mar 2026): 1 Apr 00:30 Kyiv (+03:00) → «7 днів» from 26 Mar, midnight +02:00
    expect(periodStart('7d', Date.parse('2026-03-31T21:30:00Z'))?.toISOString()).toBe(
      '2026-03-25T22:00:00.000Z',
    )
    expect(periodStart('ever', now)).toBeNull()
  })

  it('joins the tab, the search and the filters', () => {
    const w = orderWhere(findTab('new'), '', { pay: 'bank' })
    expect(w).toEqual({
      and: [
        { status: { equals: 'processing' } },
        { and: [{ 'payment.type': { equals: 'bank' } }] },
      ],
    })
  })
})

describe('saved views', () => {
  it('keeps the list keys sorted, without empty ones or the default tab', () => {
    const keys = ['tab', 'q', 'carrier', 'pay']
    expect(viewQuery({ pay: 'cod', tab: 'all', carrier: 'np', page: '3', q: '' }, keys)).toBe(
      'carrier=np&pay=cod',
    )
    expect(viewQuery({ carrier: 'np', pay: 'cod' }, keys)).toBe(
      viewQuery({ pay: 'cod', carrier: 'np' }, keys),
    )
    expect(viewQuery({ tab: 'new', q: 'Київ' }, keys)).toBe('q=%D0%9A%D0%B8%D1%97%D0%B2&tab=new')
    expect(viewQuery(undefined, keys)).toBe('')
  })
})
