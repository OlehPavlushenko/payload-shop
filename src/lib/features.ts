// Is a feature («додаток») on for this shop? Two levels (features/catalog): the developer offers it — in the shop's
// own admin («Додатки», role «Розробник», global shop-apps `offered`), else the client's config as the default
// (clients/<CLIENT>/client.config.ts, linked by scripts/theme-link.mjs as src/themes/active/client) — and the owner's
// choice in «Налаштування → Додатки» (global shop-apps `enabled`) switches it, else its defaultOn. The owner's choice is kept in
// memory (globalThis, shared by the admin and the storefront bundles of the one server process): loaded by
// payload.config onInit and set again when the global is saved (globals/ShopApps). featureOn() is synchronous and
// server-side; featureGate() answers an API route of a feature that is off with 404. FEATURES_OFF=quiz,chat (env)
// turns features off for a test without editing anything.
import client from '@/themes/active/client'
import { FEATURES, type FeatureKey } from '@/features/catalog'

const forcedOff = new Set(
  (typeof process !== 'undefined' ? (process.env.FEATURES_OFF ?? '') : '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
)

export const clientConfig = client

type Choices = Partial<Record<FeatureKey, boolean>>
const store = globalThis as typeof globalThis & { __shopApps?: Choices; __shopOffered?: Choices }

const choicesOf = (value: unknown): Choices => {
  const out: Choices = {}
  if (value && typeof value === 'object') {
    for (const k of Object.keys(FEATURES) as FeatureKey[]) {
      const v = (value as Record<string, unknown>)[k]
      if (typeof v === 'boolean') out[k] = v
    }
  }
  return out
}

/** The developer's offer (shop-apps `offered`): what was set; the rest follows the client's config. */
export function setOffered(value: unknown) {
  store.__shopOffered = choicesOf(value)
}

/** The owner's choices (from the shop-apps global): what was switched, the rest follows defaultOn. */
export function setAppChoices(value: unknown) {
  store.__shopApps = choicesOf(value)
}

/** Offered to this shop by the developer, else by its config (the owner can see and switch it). */
export const featureOffered = (key: FeatureKey) =>
  !forcedOff.has(key) && (store.__shopOffered?.[key] ?? client.features[key] === true)

export function featureOn(key: FeatureKey): boolean {
  if (!featureOffered(key)) return false
  return store.__shopApps?.[key] ?? FEATURES[key].defaultOn
}

/** For an API route of a feature: a 404 Response when it is off, else null. */
export function featureGate(key: FeatureKey): Response | null {
  return featureOn(key) ? null : Response.json({ error: 'Not found' }, { status: 404 })
}

/** Every feature with its label and state («Додатки», the developer's list). */
export const featureList = () =>
  (Object.keys(FEATURES) as FeatureKey[]).map((key) => ({
    key,
    label: FEATURES[key].label,
    text: FEATURES[key].text,
    offered: featureOffered(key),
    on: featureOn(key),
  }))

const offBlocks = () =>
  new Set(
    (Object.keys(FEATURES) as FeatureKey[])
      .filter((k) => !featureOn(k))
      .flatMap((k) => (FEATURES[k] as { blocks?: string[] }).blocks ?? []),
  )

const offPaths = () =>
  (Object.keys(FEATURES) as FeatureKey[])
    .filter((k) => !featureOn(k))
    .flatMap((k) => (FEATURES[k] as { paths?: string[] }).paths ?? [])

/** Does a link lead somewhere that is on? False for an address of a feature that is off (/bundle, /bundle/…, /quiz):
 * the header and footer menus leave such links out. */
export function pathOn(url: string | null | undefined) {
  if (!url) return true
  const path = url.replace(/^https?:\/\/[^/]+/, '').split(/[?#]/)[0]
  return !offPaths().some((p) => path === p || path.startsWith(p + '/'))
}

/** Is a layout block shown? False for the blocks of a feature that is off (RenderBlocks leaves them out). */
export const blockOn = (blockType: string | null | undefined) =>
  !blockType || !offBlocks().has(blockType)
