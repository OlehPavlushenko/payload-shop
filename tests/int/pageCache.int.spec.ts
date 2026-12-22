// lib/pageCache: which requests may get a ready catalogue page (a browser, no filters, no draft preview), one render
// for visitors who come together, and that a change drops the pages — also a render that began before it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { cachedPage, cacheKey, dropPages } from '@/lib/pageCache'

const req = (
  url: string,
  headers: Record<string, string> = { 'sec-fetch-dest': 'document' },
  cookies: string[] = [],
  method = 'GET',
) => ({
  method,
  headers: new Headers(headers),
  cookies: { has: (n: string) => cookies.includes(n) },
  nextUrl: new URL(url, 'http://shop.test'),
})
const html = (text: string, status = 200) =>
  new Response(text, { status, headers: { 'content-type': 'text/html' } })
const textOf = (p: Awaited<ReturnType<typeof cachedPage>>) =>
  p?.body ? new TextDecoder().decode(p.body) : null
const get = (key = '/shop') => cachedPage(key, 'http://shop.test', 'Chrome')

describe('cacheKey', () => {
  it('takes the catalogue pages without filters, ad tags allowed', () => {
    expect(cacheKey(req('/shop'))).toBe('/shop')
    expect(cacheKey(req('/catalog/zdorovia?utm_source=ig&gclid=1'))).toBe('/catalog/zdorovia')
    expect(cacheKey(req('/brands/biox'))).toBe('/brands/biox')
    expect(cacheKey(req('/shop', { accept: 'text/html,*/*' }))).toBe('/shop')
  })
  it('leaves everything else to Next', () => {
    expect(cacheKey(req('/shop?page=2'))).toBeNull()
    expect(cacheKey(req('/shop?q=омега'))).toBeNull()
    expect(cacheKey(req('/catalog/a/b'))).toBeNull()
    expect(cacheKey(req('/products/a'))).toBeNull()
    expect(cacheKey(req('/shop', { 'sec-fetch-dest': 'empty' }))).toBeNull()
    expect(cacheKey(req('/shop', { 'sec-fetch-dest': 'iframe' }))).toBeNull()
    expect(cacheKey(req('/shop', { accept: '*/*' }))).toBeNull()
    expect(cacheKey(req('/shop', undefined, ['__prerender_bypass']))).toBeNull()
    expect(cacheKey(req('/shop', undefined, [], 'POST'))).toBeNull()
    expect(
      cacheKey(req('/shop', { 'sec-fetch-dest': 'document', 'user-agent': 'Googlebot/2.1' })),
    ).toBeNull()
  })
})

describe('cachedPage', () => {
  beforeEach(() => dropPages())
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('renders once for visitors who come together, then answers from memory', async () => {
    const fetch = vi.fn(async () => html('one'))
    vi.stubGlobal('fetch', fetch)
    const both = await Promise.all([get(), get()])
    expect(both.map(textOf)).toEqual(['one', 'one'])
    expect((await get())?.hit).toBe(true)
    expect(fetch).toHaveBeenCalledTimes(1)
  })
  it('renders again after a change and after a minute', async () => {
    vi.useFakeTimers()
    let n = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => html(String(++n))),
    )
    expect(textOf(await get())).toBe('1')
    dropPages()
    expect(textOf(await get())).toBe('2')
    vi.advanceTimersByTime(61_000)
    expect(textOf(await get())).toBe('3')
  })
  it('does not keep a render that began before the change', async () => {
    let finish = (_: Response) => {}
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementationOnce(() => new Promise<Response>((r) => (finish = r)))
        .mockImplementation(async () => html('new')),
    )
    const early = get()
    dropPages()
    finish(html('old'))
    await early
    expect(textOf(await get())).toBe('new')
  })
  it('leaves a missing page and a failed read to Next', async () => {
    const fetch = vi.fn(async () => html('no', 404))
    vi.stubGlobal('fetch', fetch)
    expect(await get('/catalog/nope')).toBeNull()
    expect(await get('/catalog/nope')).toBeNull()
    expect(fetch).toHaveBeenCalledTimes(1)
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')))
    expect(await get()).toBeNull()
  })
})
