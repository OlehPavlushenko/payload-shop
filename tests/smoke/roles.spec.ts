// Smoke — admin roles (access/roles): the test manager and content manager (tests/smoke/prepare.ts) sign in over the
// REST API and try what their role allows and what it doesn't — the manager reads subscribers but can't change a
// product, discounts or the checkout settings; the content manager changes products and the header but can't read
// subscribers; only the content job adds redirects; neither can make themselves the owner. The content
// manager's admin menu has no «Замовлення» / «Клієнти», and «Незавершені» says «Немає доступу». The developer
// («Розробник») edits products and offers apps («Додатки»), but reads no orders, buyers, subscribers or analytics;
// a manager can't offer apps.
import type { APIRequestContext } from '@playwright/test'

import { SMOKE_STAFF } from './env'
import { expect, test } from './fixtures'

async function signIn(request: APIRequestContext, who: { email: string; password: string }) {
  const r = await request.post('/api/users/login', { data: who })
  expect(r.ok()).toBe(true)
  const { token } = (await r.json()) as { token: string }
  return { Authorization: `JWT ${token}` }
}

test('roles: each staff role gets only its own part of the admin', async ({ page, request }) => {
  const { docs } = (await (await request.get('/api/products?limit=1&depth=0')).json()) as {
    docs: { id: number }[]
  }
  const product = `/api/products/${docs[0].id}`
  const json = { 'content-type': 'application/json' }

  const m = await signIn(request, SMOKE_STAFF.manager)
  expect((await request.get('/api/subscribers?limit=1', { headers: m })).status()).toBe(200)
  expect((await request.patch(product, { headers: { ...m, ...json }, data: {} })).status()).toBe(
    403,
  )
  expect((await request.get('/api/discounts?limit=1', { headers: m })).status()).toBe(403)
  expect(
    (
      await request.post('/api/globals/checkout-settings', { headers: { ...m, ...json }, data: {} })
    ).status(),
  ).toBe(403)
  expect(
    (
      await request.post('/api/redirects', {
        headers: { ...m, ...json },
        data: { from: '/smoke-m', type: '301', to: { type: 'custom', url: '/' } },
      })
    ).status(),
  ).toBe(403)

  const e = await signIn(request, SMOKE_STAFF.editor)
  expect((await request.get('/api/subscribers?limit=1', { headers: e })).status()).toBe(403)
  expect((await request.patch(product, { headers: { ...e, ...json }, data: {} })).status()).toBe(
    200,
  )
  expect(
    (
      await request.post('/api/redirects', {
        headers: { ...e, ...json },
        data: { from: '/smoke-old', type: '301', to: { type: 'custom', url: '/' } },
      })
    ).status(),
  ).toBe(201)

  const d = await signIn(request, SMOKE_STAFF.developer)
  // Orders: like any signed-in person, only «their own» (none) — never the shop's
  expect(
    (
      (await (await request.get('/api/orders?limit=1', { headers: d })).json()) as {
        totalDocs: number
      }
    ).totalDocs,
  ).toBe(0)
  expect((await request.get('/api/subscribers?limit=1', { headers: d })).status()).toBe(403)
  const users = (await (await request.get('/api/users?limit=5', { headers: d })).json()) as {
    totalDocs: number
  }
  expect(users.totalDocs).toBe(1) // only itself
  expect((await request.patch(product, { headers: { ...d, ...json }, data: {} })).status()).toBe(
    200,
  )
  // «feeds» shows nothing on the storefront, so the other tests still see the client's own set of apps
  expect(
    (
      await request.post('/api/globals/shop-apps/toggle', {
        headers: { ...d, ...json },
        data: { key: 'feeds', offer: true },
      })
    ).status(),
  ).toBe(200)
  expect(
    (
      await request.post('/api/globals/shop-apps/toggle', {
        headers: { ...m, ...json },
        data: { key: 'feeds', offer: true },
      })
    ).status(),
  ).toBe(403)

  for (const h of [m, e, d]) {
    const { user } = (await (await request.get('/api/users/me', { headers: h })).json()) as {
      user: { id: number }
    }
    await request.patch(`/api/users/${user.id}`, {
      headers: { ...h, ...json },
      data: { roles: ['admin'] },
    })
    const after = (await (await request.get('/api/users/me', { headers: h })).json()) as {
      user: { roles: string[] }
    }
    expect(after.user.roles).not.toContain('admin')
  }

  await page.request.post('/api/users/login', { data: SMOKE_STAFF.editor })
  await page.goto('/admin')
  const menu = page.locator('.shop-nav')
  await expect(menu.getByRole('link', { name: /^Товари/ })).toBeVisible()
  await expect(menu.getByRole('link', { name: /^Замовлення/ })).toHaveCount(0)
  await expect(menu.getByRole('link', { name: /^Клієнти/ })).toHaveCount(0)
  await page.goto('/admin/recovery')
  await expect(page.getByRole('heading', { level: 1, name: 'Немає доступу' })).toBeVisible()

  await page.request.post('/api/users/login', { data: SMOKE_STAFF.developer })
  await page.goto('/admin/apps')
  await expect(page.getByRole('switch', { name: /: запропонувати$/ }).first()).toBeVisible()
  await page.screenshot({ path: 'data/smoke/shots/admin-apps-developer.png', fullPage: true })
  await expect(menu.getByRole('link', { name: /^Замовлення/ })).toHaveCount(0)
  await expect(menu.getByRole('link', { name: /^Аналітика/ })).toHaveCount(0)
  await page.goto('/admin/analytics')
  await expect(page.getByRole('heading', { level: 1, name: 'Немає доступу' })).toBeVisible()
})
