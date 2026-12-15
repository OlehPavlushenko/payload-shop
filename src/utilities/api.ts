// Browser requests to our own server, one way everywhere (storefront and admin): api() sends JSON with the session
// cookie and throws an Error with a Ukrainian message when the answer is not ok (our endpoints' { ok: false, message },
// Payload's { errors: [{ message, data: { errors: [{ label }] } }] }, or no connection; a 2xx `null` / 204 is an
// answer, not an error); useJson() loads a GET answer in a component — an older answer never overwrites a newer one
// (AbortController), reload() asks again keeping the shown answer, a new url shows nothing until its own answer
// (keepPrevious: the old one stays — for summaries, never for pickers). Uses React only; no SWR (code-style §9).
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
  // undefined = the body isn't JSON (an HTML error page, a cut answer); null is a valid «nothing» answer
  const j = (r.status === 204 ? null : await r.json().catch(() => undefined)) as
    (T & Answer) | null | undefined
  if (!r.ok || j === undefined || j?.ok === false)
    throw new Error(answerMessage(j, r.ok ? 'Сервер не відповів' : fallback))
  return j as T
}

/**
 * Like api(), but a failure comes back as `{ ok: false, message }` instead of a throw (for «show the message» UIs).
 * Without a server message `message` is '' (unless `fallback` is given), so the caller's `d.message || '…'` applies.
 */
export function tryApi<T extends object = Record<string, unknown>>(
  url: string,
  body?: unknown,
  init?: RequestInit & { fallback?: string },
): Promise<(T & { ok?: true; message?: string }) | { ok: false; message: string }> {
  return api<T>(url, body, { fallback: '', ...init }).catch((e: Error) => ({
    ok: false as const,
    message: e.message,
  }))
}

/**
 * GET `url` in a component; null = don't ask (yet). `data` is this url's last good answer (kept through reload();
 * with `keepPrevious` also the previous url's until the new one answers), `error` the last failure's message
 * (`fallback` when the answer carries none), `loading` while a request is out.
 */
export function useJson<T>(
  url: string | null,
  { fallback, keepPrevious = false }: { fallback?: string; keepPrevious?: boolean } = {},
) {
  const [state, setState] = useState<{
    data: T | null
    dataUrl: string | null
    error: string | null
    at: string | null
  }>({ data: null, dataUrl: null, error: null, at: null })
  const [round, setRound] = useState(0)
  const reload = useCallback(() => setRound((n) => n + 1), [])

  useEffect(() => {
    if (!url) return
    const stop = new AbortController()
    api<T>(url, undefined, { signal: stop.signal, cache: 'no-store', fallback }).then(
      (data) => setState({ data, dataUrl: url, error: null, at: `${url}#${round}` }),
      (e: Error) => {
        if (e.name !== 'AbortError')
          setState((s) => ({ ...s, error: e.message, at: `${url}#${round}` }))
      },
    )
    return () => stop.abort()
  }, [url, round, fallback])

  return {
    data: url && (keepPrevious || state.dataUrl === url) ? state.data : null,
    error: url && state.at?.startsWith(`${url}#`) ? state.error : null,
    loading: !!url && state.at !== `${url}#${round}`,
    reload,
  }
}
