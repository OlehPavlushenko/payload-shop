// Smoke tests of the storefront for the other clients' shops (`pnpm test:smoke:clients [client …]`): the same code
// built with each client's config, theme preset and own components (clients/<client>), so a change in the core that
// breaks somebody else's shop shows here and not on their server. Without names: every folder of clients/ except the
// main client (CLIENT in .env, else bioharmony: `pnpm test:smoke` covers it, the admin included). The clients run one
// after another (one port, ~4 min each) over a fresh copy of the dev database (tests/smoke/server.mjs); a failed one
// doesn't stop the rest. SMOKE_SKIP_BUILD=1 reuses the last builds. Prints a summary, exits 1 when any failed.
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const has = (c) => existsSync(path.join(root, 'clients', c, 'client.config.ts'))
const envFile = path.join(root, '.env')
const saved =
  existsSync(envFile) && /^CLIENT=["']?([a-z0-9-]+)/m.exec(readFileSync(envFile, 'utf8'))
const main = process.env.CLIENT || (saved ? saved[1] : 'bioharmony')

const asked = process.argv.slice(2)
const wrong = asked.filter((c) => !has(c))
if (wrong.length) {
  console.error(`No such client: ${wrong.join(', ')} (a folder in clients/ with client.config.ts)`)
  process.exit(1)
}
const clients = asked.length
  ? asked
  : readdirSync(path.join(root, 'clients')).filter((c) => c !== main && has(c))

const results = clients.map((client) => {
  console.log(`\n=== ${client}`)
  const started = Date.now()
  const { status } = spawnSync(
    process.execPath,
    [
      path.join(root, 'node_modules/@playwright/test/cli.js'),
      'test',
      '--project=desktop',
      '--project=phone',
    ],
    { cwd: root, env: { ...process.env, SMOKE_CLIENT: client }, stdio: 'inherit' },
  )
  return { client, ok: status === 0, seconds: Math.round((Date.now() - started) / 1000) }
})

console.log('\n=== Summary')
for (const r of results) console.log(`${r.ok ? 'passed' : 'FAILED'}  ${r.client}  ${r.seconds} s`)
process.exit(results.every((r) => r.ok) ? 0 : 1)
