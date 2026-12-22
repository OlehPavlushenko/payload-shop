// Signs that something set up in the shop is still a sample, for «Готовність до продажів» on the admin home
// (components/admin/Dashboard/SetupChecklist): a key of a test cash register, a legal page that is a stub, the
// reviews made by scripts/seed-demo. Pure rules without Payload or env, tested in tests/int/readiness.int.spec.ts.

/** The e-mail domain that marks the made-up reviews (scripts/seed-demo, scripts/lib/demo-review-photos) */
export const DEMO_REVIEW_DOMAIN = '@demo.local'

/** Checkbox gives test cash registers a licence key that starts with «test» */
export const isTestLicense = (key: string | undefined) => /^\s*test/i.test(key ?? '')

// A real offer or privacy policy takes pages; the samples are 260–360 characters
const LEGAL_MIN = 1500

/** A legal page still to be written: empty, too short, or saying that the shop is a demo */
export const isStubText = (text: string) =>
  text.trim().length < LEGAL_MIN || /демо-?\s?магазин/i.test(text)

/** The page a «Сторінка оферти» link opens: its slug, or null for another site's address (not ours to check) */
export function legalSlug(link: string | null | undefined): string | null {
  const path = link?.trim() || '/terms-and-conditions'
  if (/^https?:\/\//i.test(path)) return null
  return path.split(/[?#]/)[0]!.replace(/^\/+|\/+$/g, '')
}
