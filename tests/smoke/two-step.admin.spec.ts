// Smoke — the second step of staff sign-in: a tester turns it on in the profile (QR code, first code, spare codes), the
// password alone no longer opens the admin (neither sign-in nor a new password), the sign-in page asks for the code, a
// spare one works, the owner turns it off. Runs on the smoke DB copy. SHOTS=<folder> saves the looks.
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import { codeAt, stepOf } from '@/lib/totp.server'

import { SMOKE_ADMIN, SMOKE_STAFF } from './env'
import { expect, test } from './fixtures'

const who = SMOKE_STAFF.developer
const shots = process.env.SHOTS

test('admin: sign-in with a code from the app', async ({ page, playwright, baseURL }) => {
  const shot = async (name: string) => {
    if (!shots) return
    for (const width of [402, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await page.waitForTimeout(400)
      await page.screenshot({ path: path.join(shots, `${name}-${width}.png`) })
    }
  }
  const login = await page.request.post('/api/users/login', { data: who })
  const { user } = (await login.json()) as { user: { id: number } }
  const id = user.id
  const owner = await playwright.request.newContext({ baseURL })
  await owner.post('/api/users/login', { data: SMOKE_ADMIN })
  // Another device, signed in with the password alone before: signed out when the code is turned on
  const other = await playwright.request.newContext({ baseURL })
  await other.post('/api/users/login', { data: who })
  try {
    await page.goto('/admin/account')
    const box = page.locator('.two-step')
    await box.scrollIntoViewIfNeeded()
    await shot('off')
    await box.getByRole('button', { name: 'Увімкнути' }).click()
    const secret = (await box.locator('code').innerText()).replace(/\s/g, '')
    await shot('scan')
    // Someone at an unlocked computer doesn't know the password
    const bad = await page.request.post(`/api/users/${id}/two-step/confirm`, {
      data: { secret, code: codeAt(secret, stepOf(Date.now())), password: 'not-the-password' },
    })
    expect(bad.status()).toBe(400)
    await box.getByLabel('Пароль від адмінки').fill(who.password)
    await box.getByLabel('Код із застосунку').fill(codeAt(secret, stepOf(Date.now())))
    await box.getByRole('button', { name: 'Увімкнути' }).click()
    await expect(box.locator('.two-step__codes li')).toHaveCount(10)
    const spare = await box.locator('.two-step__codes li').allInnerTexts()
    await shot('codes')
    await box.getByRole('button', { name: 'Коди збережено' }).click()
    await expect(box).toContainText('Запасних кодів: 10')

    expect((await (await other.get('/api/users/me')).json()).user).toBeNull()

    // The key is in no answer, and the profile still saves
    const me = await page.request.get(`/api/users/${id}?depth=0`)
    expect(await me.text()).not.toMatch(/twoStep|two_step/)
    expect((await page.request.patch(`/api/users/${id}`, { data: { name: 'Смоук' } })).ok()).toBe(
      true,
    )

    await page.context().clearCookies()
    const bare = await page.request.post('/api/users/login', { data: who })
    expect(bare.status()).toBe(401)
    expect(bare.headers()['set-cookie']).toBeUndefined()

    await page.goto('/admin/login?redirect=%2Fadmin%2Faccount')
    await shot('login')
    await page.locator('#field-email').fill(who.email)
    await page.locator('#field-password').fill(who.password)
    await page.getByRole('button', { name: 'Увійти' }).click()
    await page.locator('#field-code').fill('000 000')
    await page.getByRole('button', { name: 'Підтвердити' }).click()
    await expect(page.getByRole('alert').first()).toContainText('Код не підходить')
    await shot('code')
    await page.locator('#field-code').fill(spare[0]!)
    await page.getByRole('button', { name: 'Підтвердити' }).click()
    await expect(page.locator('.two-step')).toContainText('Запасних кодів: 9')

    // A reset letter: the new password is saved, but nobody is signed in by it
    const anon = await playwright.request.newContext({ baseURL })
    await anon.post('/api/users/forgot-password', { data: { email: who.email } })
    const db = new DatabaseSync(path.resolve('data/smoke/smoke.db'), { readOnly: true })
    const row = db.prepare('SELECT reset_password_token AS t FROM users WHERE id = ?').get(id)
    db.close()
    const reset = await anon.post('/api/users/reset-password', {
      data: { token: (row as { t: string }).t, password: who.password },
    })
    expect(reset.ok()).toBe(true)
    expect((await reset.json()).token).toBeFalsy()
    expect((await (await anon.get('/api/users/me')).json()).user).toBeNull()
    expect((await anon.post('/api/users/login', { data: who })).status()).toBe(401)
    await anon.dispose()

    // Others can't touch it, the owner can (a lost phone)
    const off = `/api/users/${id}/two-step/off`
    await page.context().clearCookies()
    expect((await page.request.post(off, { data: {} })).status()).toBe(403)
    await page.request.post('/api/users/login', { data: SMOKE_STAFF.manager })
    expect((await page.request.post(off, { data: {} })).status()).toBe(403)
    expect((await page.request.get(`/api/users/${id}/two-step`)).status()).toBe(403)
    expect((await owner.post(off, { data: {} })).ok()).toBe(true)
    expect((await page.request.post('/api/users/login', { data: who })).ok()).toBe(true)
  } finally {
    // Later tests sign in with the password alone
    await owner.post(`/api/users/${id}/two-step/off`, { data: {} })
    await owner.dispose()
    await other.dispose()
  }
})
