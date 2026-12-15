// Makes a release of the shop core: `pnpm release patch|minor|major` (the very first one: `pnpm release` keeps the
// version in package.json). Checks that the working tree is committed, runs the checks (types, lint, integration and
// smoke tests; --skip-tests only when they just passed), bumps package.json, writes the release's entry at the top of
// CHANGELOG.md (the commits since the last tag and how many database migrations it brings), commits «Release vX.Y.Z»
// and tags it. Nothing is pushed: push the branch and the tag when you decide, then run deploy/update.sh vX.Y.Z on
// each client's VPS. Uses git, pnpm, node:child_process / node:fs.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const args = process.argv.slice(2)
const bump = args.find((a) => ['patch', 'minor', 'major'].includes(a))
const skipTests = args.includes('--skip-tests')
// --trailer "Co-Authored-By: …": a line added under the release commit's message
const trailer = args.includes('--trailer') ? args[args.indexOf('--trailer') + 1] : ''

const git = (...a) => {
  const r = spawnSync('git', a, { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${r.stderr.trim()}`)
  return r.stdout.trim()
}
const run = (cmd) => {
  console.log(`\n> ${cmd}`)
  if (spawnSync(cmd, { stdio: 'inherit', shell: true }).status !== 0) {
    console.error(`\n✗ «${cmd}» failed — no release made.`)
    process.exit(1)
  }
}
const stop = (msg) => {
  console.error(`✗ ${msg}`)
  process.exit(1)
}

// 1. A clean tree: the release is exactly what is committed
if (git('status', '--porcelain', '--untracked-files=no'))
  stop('Uncommitted changes: commit or stash them first.')

// 2. The new version
const tags = git('tag', '--list', 'v*', '--sort=-v:refname').split('\n').filter(Boolean)
const last = tags[0] ?? null
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
let version = pkg.version
if (last) {
  if (!bump) stop(`Say what kind of release: pnpm release patch | minor | major (last: ${last}).`)
  const [ma, mi, pa] = last.slice(1).split('.').map(Number)
  version =
    bump === 'major'
      ? `${ma + 1}.0.0`
      : bump === 'minor'
        ? `${ma}.${mi + 1}.0`
        : `${ma}.${mi}.${pa + 1}`
} else if (bump) {
  stop(
    `No release yet: the first one keeps package.json's version (${version}) — run «pnpm release» without ${bump}.`,
  )
}
const tag = `v${version}`
if (tags.includes(tag)) stop(`${tag} already exists.`)

// 3. The checks (the same as before every update in deploy/README.md)
if (!skipTests) {
  run('pnpm -s tsc --noEmit -p .')
  run('pnpm -s lint')
  run('pnpm -s test:int')
  run('pnpm -s test:smoke')
}

// 4. What's in it: commit subjects since the last tag, new migrations
const range = last ? [`${last}..HEAD`] : []
const subjects = git('log', ...range, '--no-merges', '--format=%s')
  .split('\n')
  .filter((s) => s && !/^Release v\d/.test(s))
const migrations = git(
  'log',
  ...range,
  '--diff-filter=A',
  '--name-only',
  '--format=',
  '--',
  'src/migrations/*.ts',
)
  .split('\n')
  .filter((f) => f && !f.endsWith('index.ts'))
const date = new Date().toISOString().slice(0, 10)
const entry = [
  `## ${tag} — ${date}`,
  '',
  last
    ? `Changes since ${last} (${subjects.length}):`
    : `First release: everything up to now (${subjects.length} changes; the full list is git log).`,
  '',
  ...(last ? subjects.map((s) => `- ${s}`) : []),
  ...(last ? [''] : []),
  migrations.length
    ? `Database migrations: ${migrations.length} new — deploy/update.sh applies them itself (a backup is made first).`
    : 'Database migrations: none.',
  '',
].join('\n')

const head =
  '<!-- Releases of the shop core, newest first: written by scripts/release.mjs (pnpm release). -->\n\n# Changelog\n\n'
const before = existsSync('CHANGELOG.md')
  ? readFileSync('CHANGELOG.md', 'utf8').replace(/^[\s\S]*?# Changelog\n\n/, '')
  : ''
writeFileSync('CHANGELOG.md', head + entry + '\n' + before)
writeFileSync(
  'package.json',
  readFileSync('package.json', 'utf8').replace(/"version":\s*"[^"]*"/, `"version": "${version}"`),
)

// 5. Commit and tag
git('add', 'package.json', 'CHANGELOG.md')
git(
  'commit',
  '-q',
  '-m',
  trailer
    ? `Release ${tag}

${trailer}`
    : `Release ${tag}`,
)
git('tag', '-a', tag, '-m', `Release ${tag}`)
console.log(`\n✓ ${tag} made (commit + tag, not pushed).`)
console.log(`  Push when ready: git push origin HEAD --follow-tags`)
console.log(`  Then on each shop's VPS: deploy/update.sh ${tag}`)
