// Load test of a live shop, step by step: N shoppers at once with no pauses (scripts/scale/load.mjs --no-writes, the
// catalogue from a local copy of the DB) for a minute per step, a pause between steps; after each step the server's
// load and memory over ssh. Stops early when p95 > 5 s or more than 2 % of requests fail. Result →
// data/scale/ramp-<date>.json. Run: node scripts/scale/ramp.mjs <base> <ssh host> [steps=10,20,50,100] [seconds=60]
// Uses node:child_process (node, ssh).
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const [base, host, stepsArg = '10,20,50,100', secondsArg = '60'] = process.argv.slice(2)
if (!base || !host) throw new Error('usage: ramp.mjs <base> <ssh host> [steps] [seconds]')
const steps = stepsArg.split(',').map(Number)
const server = () => {
  try {
    return execFileSync(
      'ssh',
      [
        host,
        'cat /proc/loadavg; free -m | awk \'/Mem:/{print $3" MB used of "$2}\'; systemctl show shop -p MemoryCurrent',
      ],
      { encoding: 'utf8', timeout: 20_000 },
    ).trim()
  } catch (e) {
    return `ssh failed: ${e.message}`
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const results = [{ before: server(), at: new Date().toISOString() }]
for (const users of steps) {
  const run = spawnSync(
    'node',
    [
      'scripts/scale/load.mjs',
      base,
      String(users),
      secondsArg,
      '--db=payload-shop.db',
      '--no-writes',
      '--tag=live',
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
  )
  process.stdout.write(run.stdout)
  const after = server()
  const { summary, rows, slowest } = JSON.parse(
    readFileSync(`data/scale/load-live-${users}.json`, 'utf8'),
  )
  results.push({ users, summary, rows, slowest, server: after })
  console.log(
    `[ramp] ${users}: ${summary.perSecond}/s p95 ${summary.p95} ms errors ${summary.errors} · ${after.replace(/\n/g, ' · ')}`,
  )
  if (summary.p95 > 5000 || summary.errors > summary.requests * 0.02) {
    console.log('[ramp] stop: the shop slowed down or failed')
    break
  }
  await sleep(30_000)
}
results.push({ end: server(), at: new Date().toISOString() })
const file = `data/scale/ramp-${new Date().toISOString().slice(0, 10)}.json`
writeFileSync(file, JSON.stringify(results, null, 2))
console.log(`[ramp] → ${file}`)
