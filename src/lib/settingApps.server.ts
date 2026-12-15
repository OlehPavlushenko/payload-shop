// The built-in apps of «Додатки» that are switched by a setting of their own (features/catalog SETTING_APPS: bonuses,
// gift cards, «Більше — вигідніше», installments info, SMS): read each one's `enabled` from its global group and
// write it back, keeping the group's other fields. Used by components/admin/Apps and the shop-apps toggle endpoint.
// Server only; Payload Local API.
import type { Payload, PayloadRequest } from 'payload'

import { SETTING_APPS, type SettingAppKey } from '@/features/catalog'

type Groups = Record<string, { enabled?: boolean | null } | null | undefined>

/** Every setting app with its current state. */
export async function settingApps(payload: Payload) {
  const doc = (await payload
    .findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
    .catch(() => null)) as Groups | null
  return (Object.keys(SETTING_APPS) as SettingAppKey[]).map((key) => {
    const def = SETTING_APPS[key]
    const enabled = doc?.[def.group]?.enabled
    return { key, ...def, on: typeof enabled === 'boolean' ? enabled : def.schemaDefault }
  })
}

/** Switch one: its group's `enabled`, the rest of the group kept as it is. Returns the saved state. */
export async function setSettingApp(req: PayloadRequest, key: SettingAppKey, on: boolean) {
  const def = SETTING_APPS[key]
  const doc = (await req.payload.findGlobal({
    slug: def.global,
    depth: 0,
    overrideAccess: true,
  })) as unknown as Groups
  const group = { ...(doc?.[def.group] ?? {}), enabled: on }
  const saved = (await req.payload.updateGlobal({
    slug: def.global,
    data: { [def.group]: group },
    depth: 0,
    overrideAccess: true,
    req,
  })) as unknown as Groups
  return saved?.[def.group]?.enabled === true
}
