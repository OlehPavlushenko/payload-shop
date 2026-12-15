// Tests for utilities/api useJson and utilities/useDebounced: null asks nothing, a new url shows nothing until it
// answers (keepPrevious: the old answer stays), an older answer never overwrites a newer one, reload() asks again, errors carry the fallback; the debounced
// value settles after the pause. fetch is stubbed. Uses vitest + @testing-library/react renderHook (jsdom).
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useJson } from '@/utilities/api'
import { useDebounced } from '@/utilities/useDebounced'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

/** fetch whose answers the test releases by hand, per URL. */
function manualFetch() {
  const waiting = new Map<string, (body: unknown, status?: number) => void>()
  const fn = vi.fn(
    (url: string, init?: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
        )
        waiting.set(url, (body, status = 200) =>
          resolve(new Response(JSON.stringify(body), { status })),
        )
      }),
  )
  vi.stubGlobal('fetch', fn)
  return {
    fn,
    answer: (url: string, body: unknown, status?: number) => waiting.get(url)!(body, status),
  }
}

describe('useJson', () => {
  it('null asks nothing', () => {
    const { fn } = manualFetch()
    const { result } = renderHook(() => useJson(null))
    expect(result.current).toMatchObject({ data: null, error: null, loading: false })
    expect(fn).not.toHaveBeenCalled()
  })

  it('a new url shows nothing until it answers; a stale answer is dropped', async () => {
    const f = manualFetch()
    const { result, rerender } = renderHook(({ url }) => useJson<{ n: number }>(url), {
      initialProps: { url: '/a' },
    })
    expect(result.current.loading).toBe(true)
    await act(async () => f.answer('/a', { n: 1 }))
    expect(result.current).toMatchObject({ data: { n: 1 }, loading: false })

    rerender({ url: '/b' })
    expect(result.current).toMatchObject({ data: null, loading: true })
    rerender({ url: '/c' })
    await act(async () => f.answer('/c', { n: 3 }))
    // /b was aborted when /c was asked: its late answer can't land
    await act(async () => f.answer('/b', { n: 2 }))
    expect(result.current).toMatchObject({ data: { n: 3 }, loading: false })
  })

  it('keepPrevious shows the old answer while the new url loads', async () => {
    const f = manualFetch()
    const { result, rerender } = renderHook(
      ({ url }) => useJson<{ n: number }>(url, { keepPrevious: true }),
      { initialProps: { url: '/a' } },
    )
    await act(async () => f.answer('/a', { n: 1 }))
    rerender({ url: '/b' })
    expect(result.current).toMatchObject({ data: { n: 1 }, loading: true })
  })

  it('reload asks again; a failure keeps the data and says why', async () => {
    const f = manualFetch()
    const { result } = renderHook(() =>
      useJson<{ n: number }>('/x', { fallback: 'Нова Пошта не відповіла' }),
    )
    await act(async () => f.answer('/x', { n: 1 }))
    act(() => result.current.reload())
    expect(result.current.loading).toBe(true)
    await act(async () => f.answer('/x', '<html>', 502))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current).toMatchObject({ data: { n: 1 }, error: 'Нова Пошта не відповіла' })
    expect(f.fn).toHaveBeenCalledTimes(2)
  })
})

describe('useDebounced', () => {
  it('settles after the pause', () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(({ v }) => useDebounced(v, 300), {
      initialProps: { v: 'a' },
    })
    rerender({ v: 'ab' })
    act(() => void vi.advanceTimersByTime(200))
    rerender({ v: 'abc' })
    act(() => void vi.advanceTimersByTime(200))
    expect(result.current).toBe('a')
    act(() => void vi.advanceTimersByTime(150))
    expect(result.current).toBe('abc')
  })
})
