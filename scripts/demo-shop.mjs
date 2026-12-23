// The demo shop with a history: a separate copy of the dev database and photos filled with half a year of made-up life, to look
// at the admin's numbers and to record videos. The dev and live databases are never written.
//   pnpm demo:shop fill            — copies payload-shop.db → data/demo/shop.db (VACUUM INTO), empties what people left
//                                    there (staff, orders, contacts), then writes buyers, orders, visits, unfinished
//                                    checkouts, requests, chats, reviews and speed (scripts/demo-shop/history.mjs) up
//                                    to this minute, and one owner to log in with (scripts/demo-shop/prepare.ts).
//   pnpm demo:shop fill --from <folder> — the same from another shop's copy: <folder>/shop.db, public/media and
//                                    review-photos (data/live-copy = the live shop without its people and orders).
//                                    All promotions are on (scripts/demo-shop/promos.ts); --plain keeps the source's own.
//   pnpm demo:shop serve [--skip-build] — a production build into .next/demo, started on :3200 on that copy with the
//                                    outside services off (no letters, SMS, payments, Telegram).
//   pnpm demo:shop serve --guest   — the same as a public look: no password, nothing can be changed (GUEST_ADMIN=1, src/lib/guest).
//   pnpm demo:shop remove          — deletes the copy and its build.
// Run `fill` again on the day of a recording: the dates count back from now. Uses node:sqlite, node:child_process, node:crypto.
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import { DEMO_OWNER } from './demo-shop/owner.mjs'

const root = path.resolve(import.meta.dirname, '..')
const dir = path.join(root, 'data/demo')
const db = path.join(dir, 'shop.db')
const dist = '.next/demo'
const PORT = '3200'
const URL = `http://localhost:${PORT}`

// Blank keys: Next keeps a variable that is already set, even empty, over .env
const OFF =
  `TELEGRAM_BOT_TOKEN SENDPULSE_CLIENT_ID SENDPULSE_CLIENT_SECRET CHECKBOX_LICENSE_KEY CHECKBOX_PIN
  CHECKBOX_LOGIN CHECKBOX_PASSWORD WAYFORPAY_MERCHANT_LOGIN WAYFORPAY_SECRET_KEY WAYFORPAY_MERCHANT_DOMAIN
  NOVA_POSHTA_API_KEY TURNSTILE_SITE_KEY TURNSTILE_SECRET ANTHROPIC_API_KEY GOOGLE_SERVICE_ACCOUNT_FILE
  GOOGLE_SERVICE_ACCOUNT_JSON SMTP_USER SMTP_PASS TURBOSMS_TOKEN`.split(/\s+/)
const env = {
  ...process.env,
  ...Object.fromEntries(OFF.map((k) => [k, ''])),
  NODE_OPTIONS: '--no-deprecation --max-old-space-size=8000',
  OUTBOUND_OFF: '1',
  JOBS_OFF: '1',
  LOCAL_IMAGES: '1',
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '9',
  DATABASE_URL: 'file:./data/demo/shop.db',
  FILES_DIR: dir,
  PAYLOAD_PUSH: 'false',
  NEXT_PUBLIC_SERVER_URL: URL,
  PAYLOAD_PUBLIC_SERVER_URL: URL,
  NEXT_DIST_DIR: dist,
  NEXT_TSCONFIG: 'tsconfig.smoke.json',
  SMOKE_BUILD: '1',
  NEXT_TELEMETRY_DISABLED: '1',
  GUEST_ADMIN: process.argv[2] === 'serve' && process.argv.includes('--guest') ? '1' : '',
  DEMO_PLAIN: process.argv.includes('--plain') ? '1' : '',
  // Its own secret: links signed in the copy must not open anything on a shop with the .env one
  PAYLOAD_SECRET: randomBytes(32).toString('hex'),
}
delete env.NODE_ENV

const node = (...args) =>
  spawnSync(process.execPath, args, { cwd: root, env, stdio: 'inherit' }).status === 0
const cmd = process.argv[2]

if (cmd === 'fill') {
  const i = process.argv.indexOf('--from')
  const from = i === -1 ? root : path.resolve(process.argv[i + 1] ?? '')
  const source = path.join(from, i === -1 ? 'payload-shop.db' : 'shop.db')
  if (from === dir || !existsSync(source)) {
    console.error(`[demo] no database to copy: ${source}`)
    process.exit(1)
  }
  mkdirSync(dir, { recursive: true })
  for (const f of [db, `${db}-wal`, `${db}-shm`]) rmSync(f, { force: true })
  const src = new DatabaseSync(source, { readOnly: true })
  src.exec(`VACUUM INTO '${db.replace(/\\/g, '/').replace(/'/g, "''")}'`)
  src.close()
  // Its own photos too: one deleted or replaced in the demo admin stays in the dev shop
  for (const d of ['public/media', 'review-photos']) {
    rmSync(path.join(dir, d), { recursive: true, force: true })
    if (existsSync(path.join(from, d)))
      cpSync(path.join(from, d), path.join(dir, d), { recursive: true })
  }
  if (!node('scripts/demo-shop/history.mjs', db)) process.exit(1)
  if (!node('node_modules/payload/bin.js', 'run', 'scripts/demo-shop/prepare.ts')) process.exit(1)
  // Pages and data an earlier build or start kept belong to the earlier copy (the wheel stayed the old one, 2026-12-22)
  for (const d of ['server/route-cache', 'cache/fetch-cache'])
    rmSync(path.join(root, dist, d), { recursive: true, force: true })
  console.log('[demo] ready: pnpm demo:shop serve')
} else if (cmd === 'serve') {
  if (!existsSync(db)) {
    console.error('[demo] no data/demo/shop.db — run `pnpm demo:shop fill` first')
    process.exit(1)
  }
  const next = 'node_modules/next/dist/bin/next'
  if (!process.argv.includes('--skip-build') || !existsSync(path.join(root, dist, 'BUILD_ID'))) {
    // The build points next-env.d.ts (git-ignored) at its own folder; put the main server's version back afterwards
    const nextEnv = path.join(root, 'next-env.d.ts')
    const before = existsSync(nextEnv) ? readFileSync(nextEnv, 'utf8') : null
    const built = node(next, 'build')
    if (before !== null) writeFileSync(nextEnv, before)
    if (!built) process.exit(1)
  }
  console.log(
    `[demo] ${URL}/admin — ${env.GUEST_ADMIN ? 'guest, read-only' : `${DEMO_OWNER.email} / ${DEMO_OWNER.password}`}. Ctrl+C stops it.`,
  )
  spawn(process.execPath, [next, 'start', '-p', PORT], { cwd: root, env, stdio: 'inherit' })
} else if (cmd === 'remove') {
  rmSync(dir, { recursive: true, force: true })
  rmSync(path.join(root, dist), { recursive: true, force: true })
  console.log('[demo] removed data/demo and .next/demo')
} else {
  console.log(
    'Usage: pnpm demo:shop fill [--from <folder>] [--plain] | serve [--skip-build] [--guest] | remove',
  )
}
