// Runs another client's shop beside `pnpm dev` to see it (docs/ARCHITECTURE.md step 5): a production build of the
// same code for CLIENT=<client> (its modules, theme preset and clients/<client>/theme components) on its own copy of
// the database, at http://localhost:3200. The copy is made once from payload-shop.db (VACUUM INTO
// data/clients/<client>/shop.db) and kept, so what you change in that shop's admin stays there; --fresh copies again.
// Outside services are off (OUTBOUND_OFF, blank keys), as in the smoke server. The build goes to .next/client-<client>;
// afterwards src/themes/active is linked back to the main client (CLIENT from .env), so `pnpm dev` keeps its own look
// (it may reload once while the build runs). Usage: pnpm client:preview demo-clay [--fresh] [--skip-build]
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const client = process.argv.slice(2).find((a) => !a.startsWith('--'))
if (!client || !existsSync(path.join(root, 'clients', client, 'client.config.ts'))) {
  console.error('Usage: pnpm client:preview <client>  (a folder in clients/ with client.config.ts)')
  process.exit(1)
}
const PORT = '3200'
const URL = `http://localhost:${PORT}`
const dir = path.join(root, 'data/clients', client)
const db = path.join(dir, 'shop.db')
// A client with a fill script has its own goods: never replace them with a copy of our database
if (
  existsSync(path.join(root, 'clients', client, 'fill')) &&
  (process.argv.includes('--fresh') || !existsSync(db))
) {
  console.error(
    `[preview] ${client} has its own data: fill it with clients/${client}/fill/index.ts (the command is in its header), without --fresh`,
  )
  process.exit(1)
}
mkdirSync(dir, { recursive: true })
if (process.argv.includes('--fresh') && existsSync(db)) rmSync(db)
if (!existsSync(db)) {
  console.log(`[preview] copying the database → data/clients/${client}/shop.db`)
  const src = new DatabaseSync(path.join(root, 'payload-shop.db'), { readOnly: true })
  src.exec(`VACUUM INTO '${db.replace(/\\/g, '/').replace(/'/g, "''")}'`)
  src.close()
}

const shopName = readFileSync(path.join(root, 'clients', client, 'client.config.ts'), 'utf8').match(
  /^  name: ['"](.+)['"],$/m,
)?.[1]
const env = {
  ...process.env,
  CLIENT: client,
  // Its own name in the header, footer, titles and letters, not the one from .env
  ...(shopName && { SITE_NAME: shopName, COMPANY_NAME: shopName }),
  NODE_OPTIONS: '--no-deprecation --max-old-space-size=8000',
  OUTBOUND_OFF: '1',
  LOCAL_IMAGES: '1',
  // PREVIEW_JOBS=1: the scheduled jobs run too (to try the blog plan, a planned publication)
  JOBS_OFF: process.env.PREVIEW_JOBS === '1' ? '0' : '1',
  DATABASE_URL: `file:./data/clients/${client}/shop.db`,
  // A client with its own photos (its fill script made data/clients/<client>/public/media) never touches ours
  ...(existsSync(path.join(dir, 'public/media')) && { FILES_DIR: dir }),
  NEXT_PUBLIC_SERVER_URL: URL,
  PAYLOAD_PUBLIC_SERVER_URL: URL,
  NEXT_DIST_DIR: `.next/client-${client}`,
  NEXT_TSCONFIG: 'tsconfig.smoke.json',
  PAYLOAD_PUSH: 'false',
  NEXT_TELEMETRY_DISABLED: '1',
  TELEGRAM_BOT_TOKEN: '',
  SENDPULSE_CLIENT_ID: '',
  SENDPULSE_CLIENT_SECRET: '',
  CHECKBOX_LICENSE_KEY: '',
  CHECKBOX_PIN: '',
  WAYFORPAY_MERCHANT_LOGIN: '',
  WAYFORPAY_SECRET_KEY: '',
  TURNSTILE_SITE_KEY: '',
  TURNSTILE_SECRET: '',
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '9',
  SMTP_USER: '',
  SMTP_PASS: '',
}
delete env.NODE_ENV

const link = (vars) =>
  spawnSync(process.execPath, [path.join(root, 'scripts/theme-link.mjs')], {
    cwd: root,
    env: vars,
    stdio: 'inherit',
  }).status === 0
// Settings cached by an earlier run: a fill script changes the database outside the shop, so nothing dropped them;
// the build reads them too
rmSync(path.join(root, `.next/client-${client}/cache/fetch-cache`), {
  recursive: true,
  force: true,
})
const nextBin = path.join(root, 'node_modules/next/dist/bin/next')
if (
  !process.argv.includes('--skip-build') ||
  !existsSync(path.join(root, `.next/client-${client}/BUILD_ID`))
) {
  const nextEnv = path.join(root, 'next-env.d.ts')
  const nextEnvBefore = existsSync(nextEnv) ? readFileSync(nextEnv, 'utf8') : null
  if (!link(env)) process.exit(1)
  console.log(`[preview] building ${client} into .next/client-${client} (a few minutes) …`)
  const build = spawnSync(process.execPath, [nextBin, 'build'], {
    cwd: root,
    env,
    stdio: ['ignore', 'inherit', 'inherit'],
  })
  // Back to the main client for `pnpm dev` and the editor
  const main = { ...process.env }
  delete main.CLIENT
  link(main)
  if (nextEnvBefore !== null) writeFileSync(nextEnv, nextEnvBefore)
  if (build.status !== 0) process.exit(1)
}

console.log(
  `[preview] ${client} at ${URL} (admin ${URL}/admin — the same logins as the copied database). Ctrl+C stops it.`,
)
const next = spawn(process.execPath, [nextBin, 'start', '-p', PORT], {
  cwd: root,
  env,
  stdio: 'inherit',
})
const stop = () => next.kill()
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
next.on('exit', (code) => process.exit(code ?? 0))
