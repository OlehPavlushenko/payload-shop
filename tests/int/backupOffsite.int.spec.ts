// deploy/backup-offsite.sh: sends the newest copy and photos, refuses a remote without encryption, a stale nightly copy
// and a copy that comes back damaged, and deletes old ones only after a good one. Runs the real script in bash on a
// temporary folder; rclone and sqlite3 are stand-ins (folders instead of a cloud).
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const windows = process.platform === 'win32'
// On Windows plain «bash» may be WSL; Git's own is next to git
const bash = windows ? 'C:/Program Files/Git/bin/bash.exe' : 'bash'
const unix = (p: string) =>
  windows
    ? p.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, d: string) => `/${d.toLowerCase()}`)
    : p

// BREAK=1: what comes back is another file. «config» answers long: a check that stops reading early must not fail
// (2026-12-24, the first real run: 4 of 5 refused a good remote)
const RCLONE = `#!/usr/bin/env bash
echo "$*" >> "$CLOUD/log"
to() { case "$1" in offsite:*) echo "$CLOUD/\${1#offsite:}" ;; *) echo "$1" ;; esac; }
case "$1" in
  config) echo "type = \${KIND:-crypt}"; seq 50000 || exit 1 ;;
  copyto) mkdir -p "$(dirname "$(to "$3")")"; cp "$(to "$2")" "$(to "$3")"
    case "$2" in offsite:*) if [ -n "\${BREAK:-}" ]; then echo BAD | gzip > "$3"; fi ;; esac ;;
  copy) mkdir -p "$(to "$3")"; cp -r "$2/." "$(to "$3")" ;;
esac
`
const SQLITE = `#!/usr/bin/env bash
if grep -q BAD "$1"; then echo damaged; else echo ok; fi
`

let root: string
const at = (...p: string[]) => path.join(root, ...p)
const log = () => (existsSync(at('cloud/log')) ? readFileSync(at('cloud/log'), 'utf8') : '')
const copy = (name: string, hoursAgo = 1) => {
  mkdirSync(at('backups', name), { recursive: true })
  writeFileSync(at('backups', name, 'shop.db'), name)
  const when = new Date(Date.now() - hoursAgo * 3600_000)
  utimesSync(at('backups', name), when, when)
}
const run = (env: Record<string, string> = {}) =>
  spawnSync(
    bash,
    [
      '-c',
      `export PATH="${unix(at('bin'))}:$PATH"; bash "${unix(path.resolve('deploy/backup-offsite.sh'))}"`,
    ],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        APP_DIR: unix(at('app')),
        BACKUP_DIR: unix(at('backups')),
        CLOUD: unix(at('cloud')),
        ...env,
      } as NodeJS.ProcessEnv,
    },
  )

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'shop-offsite-'))
  for (const d of ['bin', 'backups', 'cloud', 'app/public/media'])
    mkdirSync(at(d), { recursive: true })
  writeFileSync(at('bin/rclone'), RCLONE, { mode: 0o755 })
  writeFileSync(at('bin/sqlite3'), SQLITE, { mode: 0o755 })
  writeFileSync(at('app/public/media/a.jpg'), 'photo')
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe.skipIf(windows && !existsSync(bash))(
  'deploy/backup-offsite.sh',
  { timeout: 30_000 },
  () => {
    it('sends the newest copy and the photos, then clears old ones', () => {
      copy('2026-12-22_033000', 25)
      copy('2026-12-23_033000')
      const r = run()
      expect(r.stderr).toBe('')
      expect(r.stdout.trim()).toBe('Offsite: 2026-12-23_033000')
      expect(readdirSync(at('cloud/db'))).toEqual(['2026-12-23_033000.db.gz'])
      expect(existsSync(at('cloud/media/a.jpg'))).toBe(true)
      expect(log()).toContain('delete offsite:db --min-age 60d')
    })
    it('sends nothing to a remote without encryption', () => {
      copy('2026-12-23_033000')
      const r = run({ KIND: 's3' })
      expect(r.status).toBe(1)
      expect(r.stderr).toContain('not an encrypted remote')
      expect(existsSync(at('cloud/db'))).toBe(false)
    })
    it('fails when the nightly copy has stopped', () => {
      copy('2026-12-20_033000', 60)
      expect(run().stderr).toContain('older than 36 hours')
    })
    it('keeps the old copies when the new one comes back damaged', () => {
      copy('2026-12-23_033000')
      const r = run({ BREAK: '1' })
      expect(r.status).toBe(1)
      expect(r.stderr).toContain('damaged')
      expect(log()).not.toContain('delete')
    })
  },
)
