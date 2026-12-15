// «Можливо, gmail.com?» — a likely typo in the e-mail's domain (gmial.con, ukr.ner, gmail.co) against the mail
// services Ukrainian buyers use; null when the domain is one of them or nothing is close (a company domain stays).
// Plain function, safe in the browser (the checkout's e-mail field) and on the server.

const DOMAINS = [
  'gmail.com',
  'ukr.net',
  'i.ua',
  'meta.ua',
  'outlook.com',
  'hotmail.com',
  'yahoo.com',
  'icloud.com',
  'email.ua',
  'bigmir.net',
  'online.ua',
  'proton.me',
  'protonmail.com',
  'live.com',
]

/** Edit distance with a cap (insert, delete, replace, swap of two neighbours). */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [
    i,
    ...Array<number>(b.length).fill(0),
  ])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  }
  return d[a.length][b.length]
}

/** The corrected address, or null. */
export function emailSuggestion(email: string): string | null {
  const m = email
    .trim()
    .toLowerCase()
    .match(/^([^@\s]+)@([^@\s]+)$/)
  if (!m) return null
  const [, user, domain] = m
  if (DOMAINS.includes(domain)) return null
  let best: string | null = null
  let bestD = 3
  for (const d of DOMAINS) {
    const dist = distance(domain, d, 2)
    // Short domains (i.ua) only with one letter off
    if (dist < bestD && dist <= (d.length <= 5 ? 1 : 2)) {
      best = d
      bestD = dist
    }
  }
  return best ? `${user}@${best}` : null
}
