// Smoke tests: the shared `test` — every page starts as a returning visitor who already answered the cookie
// banner and the −10% popup (so no dialog covers the shop), console errors are collected (`consoleErrors`),
// and the carrier directory (/next/delivery) can be stubbed so checkout never needs the Nova Poshta API
// (`stubDelivery`). Helpers: needsApp / needsDefaultCard (skip what another client's shop doesn't have), isPhone, count (the «N товарів» line), cartTotal. Uses @playwright/test.
import { readFileSync } from 'node:fs'

import { test as base, expect, type Page } from '@playwright/test'

import type { FeatureKey } from '../../src/features/catalog'
import { SMOKE_SHOP_FILE } from './env'

export const STUB_CITY = { id: 'smoke-kyiv', name: 'Київ', hint: 'Київська обл.' }
export const STUB_BRANCH = { id: 'smoke-b1', name: 'Відділення №1: вул. Тестова, 1' }

type Fixtures = { consoleErrors: string[]; stubDelivery: () => Promise<void> }

export const test = base.extend<Fixtures>({
  context: async ({ context }, provide) => {
    await context.addInitScript(() => {
      try {
        localStorage.setItem('bh-subscribed', '1')
        localStorage.setItem(
          'bh-cookie-consent',
          JSON.stringify({
            analytics: false,
            marketing: false,
            preferences: false,
            at: Date.now(),
          }),
        )
        sessionStorage.setItem('bh-popup-shown', '1')
      } catch {
        // storage blocked: the dialogs would show, the tests then fail visibly
      }
    })
    await provide(context)
  },
  consoleErrors: async ({ page }, provide) => {
    const errors: string[] = []
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('pageerror', (e) => errors.push(e.message))
    await provide(errors)
  },
  stubDelivery: async ({ page }, provide) => {
    await provide(async () => {
      await page.route('**/next/delivery?**', (route) => {
        const list = new URL(route.request().url()).searchParams.get('list')
        return route.fulfill({ json: list === 'points' ? [STUB_BRANCH] : [STUB_CITY] })
      })
    })
  },
})

export { expect }

export const shop = () =>
  JSON.parse(readFileSync(SMOKE_SHOP_FILE, 'utf8')) as {
    client: string | null
    apps: FeatureKey[]
    ownCard: boolean
  }

/** Skips the test when the shop under test has no such app (clients/<client>/client.config.ts). */
export const needsApp = (key: FeatureKey) =>
  test.skip(!shop().apps.includes(key), `this client has no «${key}»`)

/** Skips the test when the client has its own product card (what the default card offers may be missing there). */
export const needsDefaultCard = () =>
  test.skip(shop().ownCard, 'this client has its own product card')

export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 768

/** The catalogue's «22 товари» line → 22. */
export async function productCount(page: Page) {
  const text = await page
    .getByRole('main')
    .getByText(/^\d+ товар/)
    .first()
    .innerText()
  return Number(text.replace(/\D.*$/, ''))
}
