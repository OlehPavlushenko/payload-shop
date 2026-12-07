// «Додатки» global (shop-apps): which of the offered apps (features/catalog, client.config) the owner has switched on
// or off — one hidden json { quiz: true, feeds: false, … }. Edited only on the «Налаштування → Додатки» page
// (components/admin/Apps) through POST /api/globals/shop-apps/toggle (owner only, offered apps only; with `setting`:
// a built-in app whose own setting is the switch, lib/settingApps.server). Saving puts the
// choice into lib/features' memory and drops the storefront's cached pages so a switched app shows or hides at once.
// Uses access/roles, lib/features, next/cache revalidatePath.
import type { GlobalAfterChangeHook, GlobalConfig } from 'payload'
import { revalidatePath } from 'next/cache'

import { allow, can } from '@/access/roles'
import { FEATURES, SETTING_APPS, type FeatureKey, type SettingAppKey } from '@/features/catalog'
import { setSettingApp } from '@/lib/settingApps.server'
import { fail, jsonBody } from '@/lib/api.server'
import { featureOffered, featureOn, setAppChoices } from '@/lib/features'

const applyChoices: GlobalAfterChangeHook = ({ doc, req: { context } }) => {
  setAppChoices((doc as { enabled?: unknown }).enabled)
  if (!context.disableRevalidate) {
    try {
      revalidatePath('/', 'layout')
    } catch {
      // Outside a Next request (scripts): nothing cached here
    }
  }
  return doc
}

export const ShopApps: GlobalConfig = {
  slug: 'shop-apps',
  label: 'Додатки',
  access: { read: allow('owner'), update: allow('owner') },
  admin: { hidden: true },
  hooks: { afterChange: [applyChoices] },
  endpoints: [
    {
      path: '/toggle',
      method: 'post',
      handler: async (req) => {
        if (!can(req.user, 'owner')) return fail('Лише для власника', 403)
        const b = await jsonBody<{ key?: string; on?: boolean; setting?: boolean }>(req)
        // A built-in app: its own setting is the switch (lib/settingApps.server)
        if (b.setting) {
          if (!b.key || !(b.key in SETTING_APPS) || typeof b.on !== 'boolean') return fail('Невідомий додаток')
          return Response.json({ ok: true, key: b.key, on: await setSettingApp(req, b.key as SettingAppKey, b.on) })
        }
        const key = b.key as FeatureKey
        if (!key || !(key in FEATURES) || !featureOffered(key) || typeof b.on !== 'boolean') return fail('Невідомий додаток')
        const current = (await req.payload.findGlobal({ slug: 'shop-apps', overrideAccess: true }).catch(() => null)) as { enabled?: Record<string, boolean> } | null
        const enabled = { ...(current?.enabled && typeof current.enabled === 'object' ? current.enabled : {}), [key]: b.on }
        await req.payload.updateGlobal({ slug: 'shop-apps', data: { enabled }, overrideAccess: true, req })
        return Response.json({ ok: true, key, on: featureOn(key) })
      },
    },
  ],
  fields: [{ name: 'enabled', type: 'json', admin: { hidden: true } }],
}

/** Load the owner's choices into memory when Payload starts (payload.config onInit). */
export async function loadAppChoices(payload: { findGlobal: (a: { slug: 'shop-apps'; overrideAccess: true }) => Promise<unknown> }) {
  try {
    const doc = (await payload.findGlobal({ slug: 'shop-apps', overrideAccess: true })) as { enabled?: unknown }
    setAppChoices(doc?.enabled)
  } catch {
    setAppChoices(null)
  }
}
