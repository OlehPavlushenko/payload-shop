// «Додатки» global (shop-apps): `offered` — which apps the developer offers this shop (role «Розробник»; unset = the
// client's config), `enabled` — which of the offered apps (features/catalog) are switched on or off; hidden json
// { quiz: true, feeds: false, … } each. Edited only on the «Налаштування → Додатки» page (components/admin/Apps)
// through POST /api/globals/shop-apps/toggle: `on` (owner or developer, offered apps only; with `setting`: a built-in
// app whose own setting is the switch, lib/settingApps.server), `offer` (developer only). Saving puts the
// choice into lib/features' memory and drops the storefront's cached pages so a switched app shows or hides at once.
// Uses access/roles, lib/features, next/cache revalidatePath.
import type { GlobalAfterChangeHook, GlobalConfig } from 'payload'
import { revalidatePath } from '@/lib/revalidate'

import { allow, can } from '@/access/roles'
import { FEATURES, SETTING_APPS, type FeatureKey, type SettingAppKey } from '@/features/catalog'
import { setSettingApp } from '@/lib/settingApps.server'
import { fail, jsonBody } from '@/lib/api.server'
import { featureOffered, featureOn, setAppChoices, setOffered } from '@/lib/features'

const applyChoices: GlobalAfterChangeHook = ({ doc, req: { context } }) => {
  setAppChoices((doc as { enabled?: unknown }).enabled)
  setOffered((doc as { offered?: unknown }).offered)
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
  access: { read: allow('setup'), update: allow('setup') },
  admin: { hidden: true },
  hooks: { afterChange: [applyChoices] },
  endpoints: [
    {
      path: '/toggle',
      method: 'post',
      handler: async (req) => {
        if (!can(req.user, 'setup')) return fail('Лише для власника чи розробника', 403)
        const b = await jsonBody<{
          key?: string
          on?: boolean
          setting?: boolean
          offer?: boolean
        }>(req)
        const current = (await req.payload
          .findGlobal({ slug: 'shop-apps', depth: 2, overrideAccess: true })
          .catch(() => null)) as {
          enabled?: Record<string, boolean>
          offered?: Record<string, boolean>
        } | null
        // The developer offers an app to this shop (or takes it back: it is off then, its data stays)
        if (typeof b.offer === 'boolean') {
          if (!can(req.user, 'develop')) return fail('Пропонувати додатки може лише розробник', 403)
          if (!b.key || !(b.key in FEATURES)) return fail('Невідомий додаток')
          const offered = {
            ...(current?.offered && typeof current.offered === 'object' ? current.offered : {}),
            [b.key]: b.offer,
          }
          await req.payload.updateGlobal({
            slug: 'shop-apps',
            data: { offered },
            overrideAccess: true,
            req,
          })
          return Response.json({ ok: true, key: b.key, on: featureOffered(b.key as FeatureKey) })
        }
        // A built-in app: its own setting is the switch (lib/settingApps.server)
        if (b.setting) {
          // These switch money settings (bonuses, gift cards, volume discounts, paid SMS): the owner's call only
          if (!can(req.user, 'owner')) return fail('Ці додатки вмикає лише власник', 403)
          if (!b.key || !(b.key in SETTING_APPS) || typeof b.on !== 'boolean')
            return fail('Невідомий додаток')
          return Response.json({
            ok: true,
            key: b.key,
            on: await setSettingApp(req, b.key as SettingAppKey, b.on),
          })
        }
        const key = b.key as FeatureKey
        if (!key || !(key in FEATURES) || !featureOffered(key) || typeof b.on !== 'boolean')
          return fail('Невідомий додаток')
        const enabled = {
          ...(current?.enabled && typeof current.enabled === 'object' ? current.enabled : {}),
          [key]: b.on,
        }
        await req.payload.updateGlobal({
          slug: 'shop-apps',
          data: { enabled },
          overrideAccess: true,
          req,
        })
        return Response.json({ ok: true, key, on: featureOn(key) })
      },
    },
  ],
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
