// Smoke tests: the shared constants — the port and address of the test server, the test admin (exists only in the
// DB copy), the copy's path. Used by playwright.config.ts, tests/smoke/*.spec.ts and tests/smoke/prepare.ts.
export const SMOKE_PORT = 3100
export const SMOKE_URL = `http://localhost:${SMOKE_PORT}`
export const SMOKE_DB = 'data/smoke/smoke.db'
export const SMOKE_ADMIN = { email: 'smoke-admin@example.test', password: 'smoke-test-password-1' }
