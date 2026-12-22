// Smoke — the site chat's start form (components/Chat/ChatWindow + useChat, POST /next/chat «start»): «Напишіть нам» →
// «Написати в чат»; «Почати чат» with empty fields marks them; a wrong contact is marked once the field is left; a
// filled form starts the thread — the question shows as the buyer's bubble and the message box appears. The server
// refuses bot user agents («headless») and forms sent within 2 s, so the test uses a desktop Chrome UA and waits.
// Desktop and phone (a full-screen sheet there); telegram notices are blocked by OUTBOUND_OFF.
import { expect, needsApp, test } from './fixtures'

test.use({
  userAgent:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
})

test('chat: the start form checks its fields and starts a thread', async ({ page }) => {
  needsApp('chat')
  // An info page: on the home page the phone's button steps aside over the story circles (utilities/useFloatingLift)
  await page.goto('/delivery-and-payment')
  await page.getByRole('button', { name: 'Напишіть нам' }).click()
  await page.getByRole('button', { name: 'Написати в чат' }).click()
  const chat = page.getByRole('dialog', { name: 'Чат з менеджером' })
  await expect(chat).toBeVisible()

  const name = chat.getByRole('textbox', { name: /Як до вас звертатися/ })
  const contact = chat.getByRole('textbox', { name: /Телефон або email/ })
  const question = chat.getByRole('textbox', { name: /Ваше питання/ })
  const startBtn = chat.getByRole('button', { name: 'Почати чат' })

  await startBtn.click()
  for (const f of [name, contact, question]) await expect(f).toHaveAttribute('aria-invalid', 'true')

  await name.fill('Смоук Чат')
  await expect(name).not.toHaveAttribute('aria-invalid', 'true')
  await contact.fill('123')
  await question.click()
  await expect(contact).toHaveAttribute('aria-invalid', 'true')
  await contact.fill('smoke-chat@example.test')
  await expect(contact).not.toHaveAttribute('aria-invalid', 'true')
  await question.fill('Смоук: чи є доставка в Київ?')
  // The server takes a form that was open at least 2 s
  await page.waitForTimeout(2200)
  await startBtn.click()

  await expect(chat.getByText('Смоук: чи є доставка в Київ?')).toBeVisible()
  await expect(chat.getByRole('textbox', { name: 'Повідомлення' })).toBeVisible()
  await expect(startBtn).toBeHidden()
})
