// Smoke tests: starts the shop's own test server (Playwright's webServer runs `node tests/smoke/server.mjs`).
// 1. Copies the dev DB (payload-shop.db, read-only, consistent snapshot through SQLite `VACUUM INTO`) to
//    data/smoke/smoke.db — the previous run's copy is overwritten; the dev DB is never written.
// 2. Writes the dev DB's order and user counts to data/smoke/dev-orders.json (tests/smoke/teardown.ts compares).
// 3. `payload run tests/smoke/prepare.ts` on the copy: managers' chats emptied, fiscal auto off, the test admin.
// 4. `next build` + `next start -p 3100` on the copy with everything outside switched off: OUTBOUND_OFF=1
//    (lib/notify.server) and blank keys for Telegram, SendPulse, Checkbox, WayForPay, Nova Poshta, Turnstile; SMTP
//    points to a closed local port. Next 16 locks its build folder, so this one builds into .next/smoke
//    (NEXT_DIST_DIR) with tsconfig.smoke.json (NEXT_TSCONFIG) and runs beside the main `pnpm dev`.
//    A production build, not a second `next dev`: dev mode compiles each page on first visit (5–20 s) and reloads
//    the open pages whenever someone edits src/ (Fast Refresh) — tests then fail at random. SMOKE_BUILD=1 skips the
//    type check in that build (next.config). SMOKE_SKIP_BUILD=1 reuses the last build (only when src/ is unchanged).
// Another client's shop (`pnpm test:smoke:clients`, scripts/smoke-clients.mjs sets SMOKE_CLIENT): the same with
//    CLIENT=<client> — its apps, theme preset and own components — built into .next/smoke-<client>; afterwards
//    src/themes/active is linked back to the main client, so `pnpm dev` keeps its look.
// The server's output goes to data/smoke/server.log (tests/smoke/teardown.ts sums up its «[OUTBOUND_OFF]» lines).
// Uses node:sqlite, node:child_process.
import { spawn, spawnSync } from 'node:child_process'
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const root = path.resolve(import.meta.dirname, '../..')
const devDb = path.join(root, 'payload-shop.db')
const dir = path.join(root, 'data/smoke')
const copy = path.join(dir, 'smoke.db')
const PORT = '3100'
const URL = `http://localhost:${PORT}`
const client = process.env.SMOKE_CLIENT || ''
const distDir = client ? `.next/smoke-${client}` : '.next/smoke'

mkdirSync(dir, { recursive: true })
const logFile = path.join(dir, 'server.log')
writeFileSync(logFile, '')
for (const f of [copy, `${copy}-wal`, `${copy}-shm`]) if (existsSync(f)) rmSync(f)

const src = new DatabaseSync(devDb, { readOnly: true })
const orders = src.prepare('SELECT COUNT(*) AS n FROM orders').get().n
const users = src.prepare('SELECT COUNT(*) AS n FROM users').get().n
src.exec(`VACUUM INTO '${copy.replace(/\\/g, '/').replace(/'/g, "''")}'`)
src.close()
writeFileSync(path.join(dir, 'dev-orders.json'), JSON.stringify({ orders, users }))
console.log(`[smoke] dev DB copied to data/smoke/smoke.db (dev orders: ${orders}, users: ${users})`)

const env = {
  ...process.env,
  ...(client ? { CLIENT: client } : {}),
  NODE_OPTIONS: '--no-deprecation --max-old-space-size=8000',
  SMOKE_BUILD: '1',
  OUTBOUND_OFF: '1',
  JOBS_OFF: '1',
  DATABASE_URL: 'file:./data/smoke/smoke.db',
  NEXT_PUBLIC_SERVER_URL: URL,
  PAYLOAD_PUBLIC_SERVER_URL: URL,
  NEXT_DIST_DIR: distDir,
  NEXT_TSCONFIG: 'tsconfig.smoke.json',
  // The copy already has the current schema (and production never pushes anyway)
  PAYLOAD_PUSH: 'false',
  NEXT_TELEMETRY_DISABLED: '1',
  // Outside services: blank (Next keeps an env var that is already set, even empty, over .env)
  TELEGRAM_BOT_TOKEN: '',
  SENDPULSE_CLIENT_ID: '',
  SENDPULSE_CLIENT_SECRET: '',
  CHECKBOX_LICENSE_KEY: '',
  CHECKBOX_PIN: '',
  CHECKBOX_LOGIN: '',
  CHECKBOX_PASSWORD: '',
  WAYFORPAY_MERCHANT_LOGIN: '',
  WAYFORPAY_SECRET_KEY: '',
  WAYFORPAY_MERCHANT_DOMAIN: '',
  NOVA_POSHTA_API_KEY: '',
  TURNSTILE_SITE_KEY: '',
  TURNSTILE_SECRET: '',
  STRIPE_SECRET_KEY: '',
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: '',
  STRIPE_WEBHOOKS_SIGNING_SECRET: '',
  // Without SMTP_HOST Payload would make an Ethereal account over the network: a closed local port instead
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '9',
  SMTP_USER: '',
  SMTP_PASS: '',
}

delete env.NODE_ENV

// The storefront's slots for the client (src/themes/active; CLIENT from the environment or .env)
const link = (vars) =>
  spawnSync(process.execPath, [path.join(root, 'scripts/theme-link.mjs')], {
    cwd: root,
    env: vars,
    stdio: 'inherit',
  }).status === 0
const linkBack = () => {
  if (client) link(process.env)
}
if (!link(env)) process.exit(1)

const prep = spawnSync(
  process.execPath,
  [path.join(root, 'node_modules/payload/bin.js'), 'run', 'tests/smoke/prepare.ts'],
  {
    cwd: root,
    env,
    stdio: ['ignore', openSync(logFile, 'a'), openSync(logFile, 'a')],
  },
)
if (prep.status !== 0) {
  linkBack()
  console.error('[smoke] prepare failed, see data/smoke/server.log')
  process.exit(1)
}

const nextBin = path.join(root, 'node_modules/next/dist/bin/next')
if (process.env.SMOKE_SKIP_BUILD !== '1' || !existsSync(path.join(root, distDir, 'BUILD_ID'))) {
  const started = Date.now()
  // The build points next-env.d.ts (git-ignored) at .next/smoke; put the main server's version back afterwards
  const nextEnv = path.join(root, 'next-env.d.ts')
  const nextEnvBefore = existsSync(nextEnv) ? readFileSync(nextEnv, 'utf8') : null
  console.log(`[smoke] building into ${distDir} …`)
  const build = spawnSync(process.execPath, [nextBin, 'build'], {
    cwd: root,
    env,
    stdio: ['ignore', openSync(logFile, 'a'), openSync(logFile, 'a')],
  })
  if (nextEnvBefore !== null) writeFileSync(nextEnv, nextEnvBefore)
  if (build.status !== 0) {
    linkBack()
    console.error('[smoke] next build failed, see data/smoke/server.log')
    process.exit(1)
  }
  console.log(`[smoke] build: ${Math.round((Date.now() - started) / 1000)} s`)
}
linkBack()
// Pages kept by the previous run belong to its database copy (a reused build served them to the first visitor)
rmSync(path.join(root, distDir, 'server/route-cache'), { recursive: true, force: true })

const next = spawn(process.execPath, [nextBin, 'start', '-p', PORT], {
  cwd: root,
  env,
  stdio: ['ignore', 'pipe', 'pipe'],
})
const log = createWriteStream(logFile, { flags: 'a' })
next.stdout.pipe(log)
next.stderr.pipe(log)
const stop = () => next.kill()
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
next.on('exit', (code) => process.exit(code ?? 0))
