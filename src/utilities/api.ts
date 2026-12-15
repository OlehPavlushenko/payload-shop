// Browser requests to our own server, one way everywhere (storefront and admin): api() sends JSON with the session
// cookie and throws an Error with a Ukrainian message when the answer is not ok (our endpoints' { ok: false, message },
// Payload's { errors: [{ message, data: { errors: [{ label }] } }] }, or no connection); useJson() loads a GET answer
// in a component — the last answer stays while a new one loads (no flicker), an older answer never overwrites a newer
// one (AbortController), reload() asks again. Uses React only; no SWR (code-style §9).
'use client'

import { useCallback, useEffect, useState } from 'react'

type Answer = {
  ok?: boolean
  message?: string
  error?: string
  errors?: { message?: string; data?: { errors?: { label?: string; path?: string }[] } }[]
}

/** The message a failed answer carries, or `fallback`. Payload validation lists the fields' labels. */
export function answerMessage(j: unknown, fallback: string): string {
  const a = (j ?? {}) as Answer
  if (a.message) return a.message
  if (a.error) return a.error
  const e = a.errors?.[0]
  if (!e) return fallback
  const fields = e.data?.errors ?? []
  return fields.length
    ? `${e.message}: ${fields.map((f) => f.label || f.path).join(', ')}`
    : e.message || fallback
}

/**
 * GET `url` (no body) or POST `body` as JSON. Resolves to the parsed answer; throws Error(message) when the status is
 * not 2xx or the answer says `ok: false`. `init` can change the method (PATCH / DELETE) or add a signal.
 */
export async function api<T = Record<string, unknown>>(
  url: string,
  body?: unknown,
  init: RequestInit & { fallback?: string } = {},
): Promise<T> {
  const { fallback = 'Не вдалося', ...rest } = init
  const send = body !== undefined
  let r: Response
  try {
    r = await fetch(url, {
      method: send ? 'POST' : 'GET',
      credentials: 'include',
      ...rest,
      headers: { ...(send ? { 'Content-Type': 'application/json' } : {}), ...(rest.headers ?? {}) },
      ...(send ? { body: JSON.stringify(body) } : {}),
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new Error('Немає звʼязку із сервером')
  }
  const j = (await r.json().catch(() => null)) as (T & Answer) | null
  if (!r.ok || !j || j.ok === false)
    throw new Error(answerMessage(j, r.ok ? 'Сервер не відповів' : fallback))
  return j
}

/** Like api(), but a failure comes back as `{ ok: false, message }` instead of a throw (for «show the message» UIs). */
export function tryApi<T extends object = Record<string, unknown>>(
  url: string,
  body?: unknown,
  init?: RequestInit & { fallback?: string },
): Promise<(T & { ok?: true; message?: string }) | { ok: false; message: string }> {
  return api<T>(url, body, init).catch((e: Error) => ({ ok: false as const, message: e.message }))
}

/**
 * GET `url` in a component; null = don't ask (yet). `data` is the last good answer (kept while a new one loads),
 * `error` the last failure's message (`fallback` when the answer carries none), `loading` while a request is out.
 */
export function useJson<T>(url: string | null, fallback?: string) {
  const [state, setState] = useState<{ data: T | null; error: string | null; at: string | null }>({
    data: null,
    error: null,
    at: null,
  })
  const [round, setRound] = useState(0)
  const reload = useCallback(() => setRound((n) => n + 1), [])

  useEffect(() => {
    if (!url) return
    const stop = new AbortController()
    api<T>(url, undefined, { signal: stop.signal, cache: 'no-store', fallback }).then(
      (data) => setState({ data, error: null, at: `${url}#${round}` }),
      (e: Error) => {
        if (e.name !== 'AbortError')
          setState((s) => ({ data: s.data, error: e.message, at: `${url}#${round}` }))
      },
    )
    return () => stop.abort()
  }, [url, round, fallback])

  return {
    data: url ? state.data : null,
    error: url ? state.error : null,
    loading: !!url && state.at !== `${url}#${round}`,
    reload,
  }
}
