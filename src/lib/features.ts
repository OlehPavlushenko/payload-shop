// Is a feature on for this shop? Reads the client's config (clients/bioharmony/client.config.ts — one client for now;
// docs/ARCHITECTURE.md step 5 picks it by CLIENT) against the list in features/catalog. featureOn() works on the
// server and in the browser (the config has no secrets); featureGate() answers an API route of a feature that is
// off with 404. FEATURES_OFF=quiz,chat (env, server only) turns features off for a test without editing the config.
import client from '../../clients/bioharmony/client.config'
import { FEATURES, type FeatureKey } from '@/features/catalog'

const forcedOff = new Set(
  (typeof process !== 'undefined' ? (process.env.FEATURES_OFF ?? '') : '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
)

export const clientConfig = client

export function featureOn(key: FeatureKey): boolean {
  return client.features[key] === true && !forcedOff.has(key)
}

/** For an API route of a feature: a 404 Response when it is off, else null. */
export function featureGate(key: FeatureKey): Response | null {
  return featureOn(key) ? null : Response.json({ error: 'Not found' }, { status: 404 })
}

/** Every feature with its label and state (the Settings page lists them). */
export const featureList = () =>
  (Object.keys(FEATURES) as FeatureKey[]).map((key) => ({ key, label: FEATURES[key].label, text: FEATURES[key].text, on: featureOn(key) }))

const offBlocks = () => new Set((Object.keys(FEATURES) as FeatureKey[]).filter((k) => !featureOn(k)).flatMap((k) => (FEATURES[k] as { blocks?: string[] }).blocks ?? []))

/** Is a layout block shown? False for the blocks of a feature that is off (RenderBlocks leaves them out). */
export const blockOn = (blockType: string | null | undefined) => !blockType || !offBlocks().has(blockType)
