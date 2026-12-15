// Tests for utilities/api (browser requests): api() answers, its Ukrainian error messages (our { ok: false, message },
// Payload's field errors, no connection) and tryApi's { ok: false } instead of a throw. fetch is stubbed. Uses vitest.
import { afterEach, describe, expect, it, vi } from 'vitest'

import { answerMessage, api, tryApi } from '@/utilities/api'

const answer = (status: number, body: unknown) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  )

afterEach(() => vi.unstubAllGlobals())

describe('api', () => {
  it('returns the answer and sends JSON with the cookie', async () => {
    answer(200, { ok: true, n: 1 })
    expect(await api('/x', { a: 1 })).toEqual({ ok: true, n: 1 })
    const [url, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(url).toBe('/x')
    expect(init).toMatchObject({ method: 'POST', credentials: 'include', body: '{"a":1}' })
  })

  it('GET without a body; PATCH through init', async () => {
    answer(200, { id: 3 })
    await api('/doc')
    await api('/doc', { t: 1 }, { method: 'PATCH' })
    const calls = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls
    expect(calls[0][1].method).toBe('GET')
    expect(calls[1][1].method).toBe('PATCH')
  })

  it('throws our message on ok: false even with 200', async () => {
    answer(200, { ok: false, message: 'Немає товару' })
    await expect(api('/x', {})).rejects.toThrow('Немає товару')
  })

  it("lists Payload's invalid fields", async () => {
    answer(400, {
      errors: [
        { message: 'Поля невірні', data: { errors: [{ label: 'Назва' }, { path: 'slug' }] } },
      ],
    })
    await expect(api('/x', {})).rejects.toThrow('Поля невірні: Назва, slug')
  })

  it('no connection and a non-JSON error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))),
    )
    await expect(api('/x')).rejects.toThrow('Немає звʼязку із сервером')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>', { status: 502 })),
    )
    await expect(api('/x', undefined, { fallback: 'Помилка' })).rejects.toThrow('Помилка')
  })

  it('tryApi gives { ok: false, message }; no server message → empty, so the caller words it', async () => {
    answer(409, { ok: false, message: 'Вже змінено' })
    expect(await tryApi('/x', {})).toEqual({ ok: false, message: 'Вже змінено' })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>', { status: 500 })),
    )
    expect(await tryApi('/x', {})).toEqual({ ok: false, message: '' })
  })

  it('a 2xx null or 204 is an answer, not an error', async () => {
    answer(200, null)
    expect(await api('/price')).toBeNull()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 204 })),
    )
    expect(await api('/x', {})).toBeNull()
  })

  it('answerMessage falls back', () => {
    expect(answerMessage(null, 'Не вдалося')).toBe('Не вдалося')
    expect(answerMessage({ error: 'E' }, 'x')).toBe('E')
  })
})
