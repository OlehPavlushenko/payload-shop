// Ukrainian phone numbers in one place — what people type (0671234567, 380…, +38 067…, 67 123 45 67) to digits,
// to «380XXXXXXXXX» (SMS, Viber, ads matching, chat contact) and to «+380 67 123 45 67» (forms, e-mails).
// Plain TypeScript: the checkout form, admin views and server code share it.

/** Only the digits of what was typed. */
export const digits = (s: string | null | undefined) => String(s || '').replace(/\D/g, '')

/** «380XXXXXXXXX» for a Ukrainian mobile / landline number, else null. */
export function phone380(raw: string | null | undefined): string | null {
  let d = digits(raw)
  if (d.length === 10 && d.startsWith('0')) d = `38${d}`
  else if (d.length === 11 && d.startsWith('80')) d = `3${d}`
  else if (d.length === 9) d = `380${d}`
  return /^380\d{9}$/.test(d) ? d : null
}

/** «+380 67 123 45 67» from whatever was typed, also while typing (a partial number stays partial). */
export function formatPhone(input: string) {
  let d = digits(input)
  if (d.startsWith('0')) d = '38' + d
  else if (d.startsWith('80')) d = '3' + d
  else if (d && !d.startsWith('380')) d = '380' + d
  d = d.slice(0, 12)
  if (!d) return ''
  const p = [d.slice(0, 3), d.slice(3, 5), d.slice(5, 8), d.slice(8, 10), d.slice(10, 12)].filter(
    Boolean,
  )
  return '+' + p.join(' ')
}
