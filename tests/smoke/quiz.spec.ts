// Smoke — «Підбір за 30 секунд» (desktop): the quiz runs to a result with products (the rule-based pick: the smoke
// server has no AI key, so the AI pick is off and must not hold the result back), the AI endpoint answers «no pick»
// without a key and to other sites, and the quiz's shop note for the AI isn't public over the API.
import { expect, needsApp, test } from './fixtures'

test('quiz gives a pick without the AI', async ({ page }) => {
  needsApp('quiz')
  await page.goto('/quiz')
  await page.getByRole('button', { name: 'Почати' }).click()
  const card = page.locator('section[aria-labelledby="quiz-title"]')
  // One answer per question until the result
  for (let i = 0; i < 6; i++) {
    if (await card.getByRole('heading', { name: /Ваша добірка/ }).isVisible()) break
    await card.locator('ul button[aria-pressed]').first().click()
    await page.waitForTimeout(1300)
  }
  await expect(card.getByRole('heading', { name: /Ваша добірка/ })).toBeVisible({ timeout: 15_000 })
  await expect(card.getByText('Підібрано ШІ')).toHaveCount(0)
  await expect(card.locator('a[href^="/products/"]').first()).toBeVisible()
})

test('quiz AI endpoint stays closed', async ({ request, baseURL }) => {
  needsApp('quiz')
  const own = await request.post('/next/quiz/ai', {
    headers: { Origin: baseURL! },
    data: { answers: [0, 0, 0] },
  })
  expect(await own.json()).toEqual({ picks: null })
  const other = await request.post('/next/quiz/ai', {
    headers: { Origin: 'https://evil.example' },
    data: { answers: [0, 0, 0] },
  })
  expect(await other.json()).toEqual({ picks: null })
  const quiz = await (await request.get('/api/globals/quiz')).json()
  expect(quiz.ai?.note).toBeUndefined()
})
