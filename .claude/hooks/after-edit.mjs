// Claude Code hook (PostToolUse on Edit / Write, .claude/settings.json): after Claude edits a file, prettier formats
// it and eslint checks .ts / .tsx / .mjs / .js; eslint errors exit 2, so Claude sees them and fixes them at once.
// Uses prettier and eslint from node_modules (the same tools as lint-staged); reads the hook JSON from stdin.
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
let raw = ''
for await (const chunk of process.stdin) raw += chunk
const file = JSON.parse(raw || '{}').tool_input?.file_path ?? ''
const skip =
  /node_modules|[\\/]\.next|[\\/]data[\\/]|src[\\/]themes[\\/]active|payload-types\.ts|importMap\.js/
if (!/\.(tsx?|mjs|js|css|scss|json)$/.test(file) || skip.test(file)) process.exit(0)

const run = (bin, args) =>
  execFileSync(process.execPath, [join(root, 'node_modules', bin), ...args], {
    cwd: root,
    stdio: 'pipe',
    env: { ...process.env, NODE_OPTIONS: '--no-deprecation' },
  })
try {
  run('prettier/bin/prettier.cjs', ['--write', '--ignore-unknown', file])
} catch {
  // an unparsable file: eslint / tsc will say why
}
if (/\.(tsx?|mjs|js)$/.test(file)) {
  try {
    run('eslint/bin/eslint.js', ['--no-warn-ignored', '--quiet', file])
  } catch (e) {
    process.stderr.write(String(e.stdout || e.message).slice(0, 4000))
    process.exit(2)
  }
}
