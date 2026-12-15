// Smoke — the security fixes of 2026-12-09 stay fixed: a product without variants refuses another product's variant at
// checkout (no buying it at that variant's price); the spin wheel's prize codes are not public; draft preview needs
// staff and a secret; /discount/<code>?redirect= stays on this site; a tester can't read saved exports or run jobs;
// the orders list shows nothing to a content manager. Runs on the smoke DB copy.
import { SMOKE_STAFF } from './env'
import { expect, test } from './fixtures'

test('security: money, codes, preview, redirects and staff-only tables', async ({
  page,
  request,
}) => {
  // 1. A foreign variant on a product without variants → refused
  const plain = (await (
    await request.get(
      '/api/products?limit=1&depth=0&where[enableVariants][not_equals]=true&where[_status][equals]=published',
    )
  ).json()) as { docs: { id: number }[] }
  const variant = (await (await request.get('/api/variants?limit=1&depth=0')).json()) as {
    docs: { id: number }[]
  }
  expect(plain.docs.length && variant.docs.length).toBeTruthy()
  const r = await request.post('/next/checkout', {
    data: {
      form: {
        fullName: 'Смоук Безпека',
        phone: '+380671110099',
        email: 'smoke-security@example.test',
        carrier: 'np',
        method: 'warehouse',
        city: 'Київ',
        cityRef: 'smoke-city',
        point: 'Відділення №1',
        pointRef: 'smoke-point',
        payment: 'cod',
      },
      items: [{ product: plain.docs[0].id, variant: variant.docs[0].id, quantity: 1 }],
    },
  })
  const answer = (await r.json()) as { ok: boolean; message?: string; errors?: object }
  expect(answer.errors ?? null).toBeNull()
  expect(r.status()).toBe(409)
  expect(answer.message).toContain('Кошик змінився')

  // 2. The wheel's codes never leave the server
  const promo = (await (await request.get('/api/globals/promo')).json()) as {
    wheel?: { segments?: { code?: string }[] }
  }
  expect((promo.wheel?.segments ?? []).some((s) => s.code)).toBe(false)

  // 3. Draft preview: no secret / no staff → refused
  expect(
    (await request.get('/next/preview?previewSecret=&path=/', { maxRedirects: 0 })).status(),
  ).toBe(403)

  // 4. A discount link can't send people to another site
  await page.goto('/discount/SMOKE?redirect=/%5Cevil.example')
  await page.waitForURL((u) => !u.pathname.startsWith('/discount'))
  expect(new URL(page.url()).origin).toBe(new URL(test.info().project.use.baseURL!).origin)

  // 5. Saved exports and the jobs runner: not for a tester
  const login = await request.post('/api/users/login', { data: SMOKE_STAFF.tester })
  const { token } = (await login.json()) as { token: string }
  const auth = { Authorization: `JWT ${token}` }
  expect((await request.get('/api/exports?limit=1', { headers: auth })).status()).toBe(403)
  expect([401, 403]).toContain(
    (await request.get('/api/payload-jobs/run', { headers: auth })).status(),
  )

  // 6. The orders list: nothing for a content manager
  await page.request.post('/api/users/login', { data: SMOKE_STAFF.editor })
  await page.goto('/admin/collections/orders')
  await expect(page.locator('.orders-list')).toHaveCount(0)
})
