// Scale test (docs/ROADMAP «Scale test: 10k+ products»): a big made-up catalogue in its own database, never the dev one.
//   pnpm scale seed [N=10000]  — copies payload-shop.db → data/scale/shop.db (VACUUM INTO), writes a YML of N products
//                                (scripts/scale/make-yml.mjs), imports it with the «Переїзд» code (scripts/scale/import.ts,
//                                timed → data/scale/import.json), then «dresses» the new products in SQL: 1–3 of the
//                                shop's own photos each and the quiz / filter values (purpose, form, features).
//   pnpm scale serve [--skip-build] — a production build into .next/scale, started on :3300 on that copy, outside
//                                services off (as client-preview / the smoke server), plus the smoke test staff.
//   pnpm scale orders [N=30000] — N made-up orders over a year (scripts/scale/orders.mjs), for the admin timings.
//   pnpm scale bench            — times the storefront and admin API on :3300 (scripts/scale/bench.mjs).
//   pnpm scale load [users] [s] — many shoppers at once on :3300 (scripts/scale/load.mjs).
// Uses node:sqlite and node:child_process.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dir = path.join(root, 'data/scale')
const db = path.join(dir, 'shop.db')
const PORT = '3300'
const URL = `http://localhost:${PORT}`
const [cmd, arg] = process.argv.slice(2)
mkdirSync(dir, { recursive: true })

const env = {
  ...process.env,
  NODE_OPTIONS: '--no-deprecation --max-old-space-size=8000',
  OUTBOUND_OFF: '1',
  LOCAL_IMAGES: '1',
  JOBS_OFF: '1',
  DATABASE_URL: 'file:./data/scale/shop.db',
  NEXT_PUBLIC_SERVER_URL: URL,
  PAYLOAD_PUBLIC_SERVER_URL: URL,
  NEXT_DIST_DIR: '.next/scale',
  NEXT_TSCONFIG: 'tsconfig.smoke.json',
  SMOKE_BUILD: '1',
  PAYLOAD_PUSH: 'false',
  NEXT_TELEMETRY_DISABLED: '1',
  // The slow statements go to the server log (lib/db/slowLog.server)
  SQL_SLOW_MS: process.env.SQL_SLOW_MS ?? '40',
  TELEGRAM_BOT_TOKEN: '',
  SENDPULSE_CLIENT_ID: '',
  SENDPULSE_CLIENT_SECRET: '',
  CHECKBOX_LICENSE_KEY: '',
  CHECKBOX_PIN: '',
  WAYFORPAY_MERCHANT_LOGIN: '',
  WAYFORPAY_SECRET_KEY: '',
  TURNSTILE_SITE_KEY: '',
  TURNSTILE_SECRET: '',
  ANTHROPIC_API_KEY: '',
  GOOGLE_SERVICE_ACCOUNT_FILE: '',
  GOOGLE_SERVICE_ACCOUNT_JSON: '',
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '9',
  SMTP_USER: '',
  SMTP_PASS: '',
}
delete env.NODE_ENV
const payloadRun = (script) =>
  spawnSync(process.execPath, [path.join(root, 'node_modules/payload/bin.js'), 'run', script], {
    cwd: root,
    env,
    stdio: 'inherit',
  }).status === 0

if (cmd === 'seed') {
  const n = Number(arg || 10000)
  for (const f of [db, `${db}-wal`, `${db}-shm`]) if (existsSync(f)) rmSync(f)
  const src = new DatabaseSync(path.join(root, 'payload-shop.db'), { readOnly: true })
  src.exec(`VACUUM INTO '${db.replace(/\\/g, '/').replace(/'/g, "''")}'`)
  src.close()
  console.log('[scale] dev DB copied → data/scale/shop.db')
  spawnSync(
    process.execPath,
    [path.join(root, 'scripts/scale/make-yml.mjs'), String(n), path.join(dir, 'catalogue.yml')],
    { stdio: 'inherit' },
  )
  if (!payloadRun('scripts/scale/import.ts')) process.exit(1)
  dress()
  if (!payloadRun('tests/smoke/prepare.ts')) process.exit(1)
  console.log('[scale] ready: pnpm scale serve')
} else if (cmd === 'serve') {
  if (!existsSync(db)) {
    console.error('[scale] no data/scale/shop.db — run `pnpm scale seed` first')
    process.exit(1)
  }
  const nextBin = path.join(root, 'node_modules/next/dist/bin/next')
  if (
    !process.argv.includes('--skip-build') ||
    !existsSync(path.join(root, '.next/scale/BUILD_ID'))
  ) {
    const nextEnv = path.join(root, 'next-env.d.ts')
    const before = existsSync(nextEnv) ? readFileSync(nextEnv, 'utf8') : null
    const t = Date.now()
    const b = spawnSync(process.execPath, [nextBin, 'build'], {
      cwd: root,
      env,
      stdio: ['ignore', 'inherit', 'inherit'],
    })
    if (before !== null) writeFileSync(nextEnv, before)
    if (b.status !== 0) process.exit(1)
    console.log(`[scale] built in ${((Date.now() - t) / 1000).toFixed(0)}s`)
  }
  console.log(`[scale] ${URL} (admin: the smoke test admin, tests/smoke/env.ts). Ctrl+C stops it.`)
  spawn(process.execPath, [nextBin, 'start', '-p', PORT], { cwd: root, env, stdio: 'inherit' })
} else if (cmd === 'orders') {
  spawnSync(
    process.execPath,
    [path.join(root, 'scripts/scale/orders.mjs'), String(arg || 30000), db],
    { cwd: root, stdio: 'inherit' },
  )
} else if (cmd === 'load') {
  spawnSync(
    process.execPath,
    [path.join(root, 'scripts/scale/load.mjs'), URL, ...process.argv.slice(3)],
    { cwd: root, stdio: 'inherit' },
  )
} else if (cmd === 'bench') {
  spawnSync(
    process.execPath,
    [path.join(root, 'scripts/scale/bench.mjs'), URL, ...process.argv.slice(3)],
    { cwd: root, stdio: 'inherit' },
  )
} else {
  console.log(
    'Usage: pnpm scale seed [N] | orders [N] | serve [--skip-build] | bench | load [users] [seconds]',
  )
}

/** Photos and filter values for the imported products (the importer brings neither). Main rows and their latest version. */
function dress() {
  const d = new DatabaseSync(db)
  const t = Date.now()
  const photos = d
    .prepare('SELECT DISTINCT image_id AS id FROM products_gallery WHERE image_id IS NOT NULL')
    .all()
    .map((r) => r.id)
  const bare = d
    .prepare(
      'SELECT p.id FROM products p WHERE NOT EXISTS (SELECT 1 FROM products_gallery g WHERE g._parent_id = p.id)',
    )
    .all()
    .map((r) => r.id)
  const latest = d.prepare('SELECT id, parent_id FROM _products_v WHERE latest = 1').all()
  const versionOf = new Map(latest.map((v) => [v.parent_id, v.id]))
  const PURPOSES = [
    'immunity',
    'detox',
    'energy',
    'digestion',
    'weight',
    'calm',
    'brain',
    'heart',
    'men',
    'skin',
    'antiage',
    'body',
    'teeth',
    'cleaning',
  ]
  const FORMS = [
    'capsules',
    'powder',
    'sachets',
    'liquid',
    'cream',
    'gel',
    'scrub',
    'spray',
    'other',
  ]
  const FEATURES = ['sugar-free', 'vegan', 'gluten-free', 'no-sls', 'eco', 'kids']
  let s = 7
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  const pick = (a) => a[Math.floor(rnd() * a.length)]
  const hex = () => Array.from({ length: 24 }, () => Math.floor(rnd() * 16).toString(16)).join('')
  const insG = d.prepare(
    'INSERT INTO products_gallery (_order, _parent_id, id, image_id) VALUES (?, ?, ?, ?)',
  )
  const insGv = d.prepare(
    'INSERT INTO _products_v_version_gallery (_order, _parent_id, image_id, _uuid) VALUES (?, ?, ?, ?)',
  )
  const ins = (table) =>
    d.prepare(`INSERT INTO ${table} ("order", parent_id, value) VALUES (?, ?, ?)`)
  const insP = ins('products_purpose')
  const insPv = ins('_products_v_version_purpose')
  const insF = ins('products_features')
  const insFv = ins('_products_v_version_features')
  const setForm = d.prepare('UPDATE products SET form = ? WHERE id = ?')
  const setFormV = d.prepare('UPDATE _products_v SET version_form = ? WHERE id = ?')
  d.exec('BEGIN')
  for (const id of bare) {
    const v = versionOf.get(id)
    const n = 1 + Math.floor(rnd() * 3)
    for (let i = 1; i <= n; i++) {
      const img = pick(photos)
      const uid = hex()
      insG.run(i, id, uid, img)
      if (v) insGv.run(i, v, img, uid)
    }
    const purposes = [...new Set([pick(PURPOSES), ...(rnd() < 0.5 ? [pick(PURPOSES)] : [])])]
    purposes.forEach((p, i) => {
      insP.run(i + 1, id, p)
      if (v) insPv.run(i + 1, v, p)
    })
    if (rnd() < 0.4) {
      insF.run(1, id, pick(FEATURES))
      if (v) insFv.run(1, v, pick(FEATURES))
    }
    const form = pick(FORMS)
    setForm.run(form, id)
    if (v) setFormV.run(form, v)
  }
  d.exec('COMMIT')
  d.close()
  console.log(
    `[scale] dressed ${bare.length} products (photos from ${photos.length}) in ${((Date.now() - t) / 1000).toFixed(1)}s`,
  )
}
