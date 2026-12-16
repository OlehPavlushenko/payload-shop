// Endpoint of «Додатки» (globals/ShopApps): POST /api/globals/shop-apps/toggle { key, on?, setting?, offer? } from
// the «Налаштування → Додатки» page (components/admin/Apps): `on` switches an offered app (owner or developer),
// `setting` a built-in app whose own setting is the switch (owner only, lib/settingApps.server), `offer` offers an
// app to this shop or takes it back (developer only). Uses access/roles, lib/api.server, lib/features,
// features/catalog.
import type { Endpoint } from 'payload'

import { can } from '@/access/roles'
import { FEATURES, SETTING_APPS, type FeatureKey, type SettingAppKey } from '@/features/catalog'
import { setSettingApp } from '@/lib/settingApps.server'
import { fail, jsonBody } from '@/lib/api.server'
import { featureOffered, featureOn } from '@/lib/features'

export const shopAppEndpoints: Endpoint[] = [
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
]
