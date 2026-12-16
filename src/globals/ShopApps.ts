// «Додатки» global (shop-apps): `offered` — which apps the developer offers this shop (role «Розробник»; unset = the
// client's config), `enabled` — which of the offered apps (features/catalog) are switched on or off; hidden json
// { quiz: true, feeds: false, … } each. Edited only on the «Налаштування → Додатки» page (components/admin/Apps)
// through POST /api/globals/shop-apps/toggle (ShopApps.endpoints.ts): `on` (owner or developer, offered apps only;
// with `setting`: a built-in app whose own setting is the switch, lib/settingApps.server), `offer` (developer only).
// Saving puts the
// choice into lib/features' memory and drops the storefront's cached pages so a switched app shows or hides at once
// (lib/settingsHooks.server applyAppChoices). Uses access/roles, lib/features.
import type { GlobalConfig } from 'payload'

import { allow } from '@/access/roles'
import { setAppChoices, setOffered } from '@/lib/features'
import { applyAppChoices } from '@/lib/settingsHooks.server'

import { shopAppEndpoints } from './ShopApps.endpoints'

export const ShopApps: GlobalConfig = {
  slug: 'shop-apps',
  label: 'Додатки',
  access: { read: allow('setup'), update: allow('setup') },
  admin: { hidden: true },
  hooks: { afterChange: [applyAppChoices] },
  endpoints: shopAppEndpoints,
  fields: [
    { name: 'enabled', type: 'json', admin: { hidden: true } },
    { name: 'offered', type: 'json', admin: { hidden: true } },
  ],
}

/** Load the owner's choices into memory when Payload starts (payload.config onInit). */
export async function loadAppChoices(payload: {
  findGlobal: (a: { slug: 'shop-apps'; depth: number; overrideAccess: true }) => Promise<unknown>
}) {
  try {
    const doc = (await payload.findGlobal({
      slug: 'shop-apps',
      depth: 0,
      overrideAccess: true,
    })) as {
      enabled?: unknown
    }
    setAppChoices(doc?.enabled)
    setOffered((doc as { offered?: unknown })?.offered)
  } catch {
    setAppChoices(null)
    setOffered(null)
  }
}
