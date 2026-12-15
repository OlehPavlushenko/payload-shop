// Smoke 11 — teaching the chat assistant (lib/chat/ai.server, collections/ChatKnowledge, components/admin/Assistant):
// a buyer marks the assistant's answer 👎 in the site chat (the thread from tests/smoke/prepare.ts, SMOKE_CHAT, put in
// the browser's «bh-chat»); a manager sees it in «Навчання помічника → Не допомогло», «Виправити» → a corrected answer
// is saved to «База знань»; the test box answers without Claude here (OUTBOUND_OFF) and names that entry as the closest.
// Runs on the smoke DB copy (admin project).
import { SMOKE_CHAT, SMOKE_STAFF } from './env'
import { expect, test } from './fixtures'

const FIXED = 'Смоук: каву краще пити через годину після прийому.'

test('assistant: a 👎 answer is fixed into the knowledge base', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })

  // The buyer: the kept thread, the chat window, 👎
  await page.goto('/')
  await page.evaluate(
    (v) => localStorage.setItem('bh-chat', v),
    JSON.stringify({ id: SMOKE_CHAT.key, token: SMOKE_CHAT.token }),
  )
  await page.reload()
  await page.getByRole('button', { name: 'Напишіть нам' }).click()
  await page.getByRole('button', { name: 'Написати в чат' }).click()
  const chat = page.getByRole('dialog', { name: 'Чат з менеджером' })
  await expect(chat.getByText(SMOKE_CHAT.answer)).toBeVisible()
  await chat.getByRole('button', { name: 'Відповідь не допомогла' }).click()
  await expect(chat.getByText('Передали менеджеру, відповість тут')).toBeVisible()
  await chat.screenshot({ path: 'data/smoke/shots/assistant-chat.png' })

  // The manager: «Не допомогло» → «Виправити» → saved
  expect((await page.request.post('/api/users/login', { data: SMOKE_STAFF.manager })).ok()).toBe(
    true,
  )
  await page.goto('/admin/assistant')
  await expect(page.getByRole('heading', { name: 'Навчання помічника' })).toBeVisible()
  const disliked = page.locator('section', {
    has: page.getByRole('heading', { name: 'Не допомогло' }),
  })
  await expect(disliked.getByText(SMOKE_CHAT.question)).toBeVisible()
  await disliked.getByRole('button', { name: 'Виправити' }).first().click()
  const editor = page.locator('#assistant-editor')
  await expect(editor.getByLabel('Питання покупця')).toHaveValue(SMOKE_CHAT.question)
  await editor.getByLabel('Відповідь магазину').fill(FIXED)
  await editor.getByRole('button', { name: 'Зберегти' }).click()
  const base = page.locator('section', { has: page.getByRole('heading', { name: /^База знань/ }) })
  await expect(base.getByText(FIXED)).toBeVisible()
  await expect(disliked.getByText('Тут порожньо — усе виправлено.')).toBeVisible()

  // The test box: no Claude in smoke tests, the closest entry is still named
  await page.getByLabel('Питання, як написав би покупець').fill('Можна пити з кавою?')
  await page.getByRole('button', { name: 'Запитати' }).click()
  await expect(page.getByText(/Помічник не відповів/)).toBeVisible()
  await expect(
    page.getByText(/Найближче в базі знань: №\d+ «Смоук: чи можна приймати разом із кавою\?»/),
  ).toBeVisible()
  await page.setViewportSize({ width: 1680, height: 1000 })
  await page.screenshot({ path: 'data/smoke/shots/assistant-admin.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: 'data/smoke/shots/assistant-admin-phone.png', fullPage: true })
})
