// Downloads from an address a staff member typed (a supplier's price list, a feed to move from, product photos)
// without letting it reach the server itself: assertPublicUrl refuses private, loopback, link-local, carrier-NAT and
// IPv4-mapped-IPv6 addresses on a live server; safeFetch follows redirects by hand (at most 4) and checks every hop,
// and reads the body as a stream, stopping at maxBytes (a missing or false Content-Length can't fill the memory).
// Left: DNS rebinding between the check and the connection (staff-only inputs; a pinned-IP agent would close it).
// Uses node:dns and node:net; the global fetch.
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

const PRIVATE_V4 = [
  /^0\./,
  /^10\./,
  /^127\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, // carrier-grade NAT 100.64/10
  /^198\.(1[89])\./, // benchmarking 198.18/15
  /^(22[4-9]|2[3-5]\d)\./, // multicast and reserved
]

function isPrivate(raw: string): boolean {
  let a = raw.toLowerCase()
  // ::ffff:127.0.0.1 and ::ffff:7f00:1 are IPv4 in disguise
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(a)
  if (mapped) a = mapped[1]
  const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(a)
  if (hex) {
    const n = (parseInt(hex[1], 16) << 16) | parseInt(hex[2], 16)
    a = [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.')
  }
  if (isIP(a) === 4) return PRIVATE_V4.some((r) => r.test(a))
  return (
    a === '::' ||
    a === '::1' ||
    /^(fc|fd|fe[89ab])/.test(a) ||
    a.startsWith('::ffff:') ||
    a.startsWith('64:ff9b:')
  )
}

/** The URL if it may be fetched; private addresses are refused on a live server (SUPPLIER_ALLOW_PRIVATE=1 allows). */
export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error('Посилання має починатися з http:// або https://')
  }
  if (!/^https?:$/.test(url.protocol))
    throw new Error('Посилання має починатися з http:// або https://')
  if (url.username || url.password)
    throw new Error('Посилання без логіна й пароля в адресі, будь ласка.')
  if (process.env.NODE_ENV !== 'production' || process.env.SUPPLIER_ALLOW_PRIVATE === '1')
    return url
  const host = url.hostname.replace(/^\[|\]$/g, '')
  const addrs = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address)
  if (!addrs.length || addrs.some(isPrivate))
    throw new Error('Це посилання веде у внутрішню мережу сервера — так не можна.')
  return url
}

type Options = {
  maxBytes: number
  timeoutMs: number
  userAgent?: string
  check?: (u: string) => Promise<URL>
}

/** GET with every redirect checked and the body capped. Throws a Ukrainian message when refused or too big. */
export async function safeFetch(
  raw: string,
  o: Options,
): Promise<{ buf: Buffer; url: URL; status: number }> {
  const check = o.check ?? assertPublicUrl
  const signal = AbortSignal.timeout(o.timeoutMs)
  let url = await check(raw.trim())
  for (let hop = 0; ; hop++) {
    const res = await fetch(url, {
      signal,
      redirect: 'manual',
      headers: { 'User-Agent': o.userAgent ?? 'ShopFetch/1.0' },
    })
    const next = res.headers.get('location')
    if (res.status >= 300 && res.status < 400 && next) {
      if (hop >= 4) throw new Error('Забагато переадресацій за цим посиланням.')
      await res.body?.cancel().catch(() => {})
      url = await check(new URL(next, url).toString())
      continue
    }
    if (!res.ok) return { buf: Buffer.alloc(0), url, status: res.status }
    if (Number(res.headers.get('content-length') || 0) > o.maxBytes)
      throw new Error(`Файл більший за ${Math.round(o.maxBytes / 1048576)} МБ.`)
    const chunks: Uint8Array[] = []
    let size = 0
    const reader = res.body?.getReader()
    while (reader) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > o.maxBytes) {
        await reader.cancel().catch(() => {})
        throw new Error(`Файл більший за ${Math.round(o.maxBytes / 1048576)} МБ.`)
      }
      chunks.push(value)
    }
    return { buf: Buffer.concat(chunks), url, status: res.status }
  }
}
