// Smoke tests: the shared constants — the port and address of the test server, the test admin (exists only in the
// DB copy) and the test staff with narrower roles (access/roles), the copy's path. Used by playwright.config.ts, tests/smoke/*.spec.ts and tests/smoke/prepare.ts.
export const SMOKE_PORT = 3100
export const SMOKE_URL = `http://localhost:${SMOKE_PORT}`
/** What the shop under test has: its apps that are on and its own components (written by tests/smoke/prepare.ts). */
export const SMOKE_SHOP_FILE = 'data/smoke/shop.json'
export const SMOKE_DB = 'data/smoke/smoke.db'
export const SMOKE_ADMIN = { email: 'smoke-admin@example.test', password: 'smoke-test-password-1' }
export const SMOKE_STAFF = {
  manager: { email: 'smoke-manager@example.test', password: 'smoke-test-password-2' },
  editor: { email: 'smoke-editor@example.test', password: 'smoke-test-password-3' },
  developer: { email: 'smoke-developer@example.test', password: 'smoke-test-password-4' },
  tester: { email: 'smoke-tester@example.test', password: 'smoke-test-password-5' },
}
/** A buyer with a confirmed e-mail and no orders (tests/smoke/prepare.ts; addresses.spec signs in as them). */
export const SMOKE_BUYER = {
  email: 'smoke-cabinet@example.test',
  password: 'smoke-test-password-6',
}
/** A site chat thread with one assistant's answer (tests/smoke/prepare.ts; assistant.admin.spec rates it 👎). */
export const SMOKE_CHAT = {
  key: '5a0c5a0c5a0c5a0c5a0c5a0c',
  token: 'smoke-chat-token-0123456789',
  question: 'Смоук: чи можна приймати разом із кавою?',
  answer: 'Смоук: так, кава не заважає.',
}
/** A received order made by tests/smoke/prepare.ts: its «Повторити замовлення» reference and product title (JSON file). */
export const SMOKE_REORDER = { file: 'data/smoke/reorder.json', name: 'Смоук Повтор' }
