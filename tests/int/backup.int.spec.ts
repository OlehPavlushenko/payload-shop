// deploy/backup.sh: which copies stay (every day for two weeks, not only the last 14 copies of a busy evening), that
// foreign folders are never deleted, and that a damaged or half-made copy fails loudly and removes nothing.
// Runs the real script in bash on a temporary folder; sqlite3 is a stand-in (a copy; «damaged» if the file says BAD).
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const windows = process.platform === 'win32'
// On Windows plain «bash» may be WSL; Git's own is next to git
const bash = windows ? 'C:/Program Files/Git/bin/bash.exe' : 'bash'
// GNU tar reads «C:/…» as a remote host, so bash gets /c/…
const unix = (p: string) =>
  windows
    ? p.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, d: string) => `/${d.toLowerCase()}`)
    : p

const SQLITE = `#!/usr/bin/env bash
case "$2" in
  .backup*) to="\${2#.backup \\'}"; cp "$1" "\${to%\\'}" ;;
  *) if grep -q BAD "$1"; then echo "row 1 missing from index"; else echo ok; fi ;;
esac
`

let root: string
const at = (...p: string[]) => path.join(root, ...p)
const copies = () => readdirSync(at('backups')).sort()
const old = (...names: string[]) =>
  names.forEach((n) => mkdirSync(at('backups', n), { recursive: true }))
const run = (env: Record<string, string> = {}) =>
  spawnSync(
    bash,
    [
      '-c',
      `export PATH="${unix(at('bin'))}:$PATH"; bash "${unix(path.resolve('deploy/backup.sh'))}"`,
    ],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        APP_DIR: unix(at('app')),
        BACKUP_DIR: unix(at('backups')),
        ...env,
      } as NodeJS.ProcessEnv,
    },
  )

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'shop-backup-'))
  for (const d of ['bin', 'backups', 'app/public/media', 'app/review-photos'])
    mkdirSync(at(d), { recursive: true })
  writeFileSync(at('bin/sqlite3'), SQLITE, { mode: 0o755 })
  writeFileSync(at('app/.env'), 'DATABASE_URL=file:./shop.db\n')
  writeFileSync(at('app/shop.db'), 'orders')
  writeFileSync(at('app/public/media/a.jpg'), 'photo')
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

// Each run starts a few dozen small processes: slow on Windows beside the other tests
describe.skipIf(windows && !existsSync(bash))('deploy/backup.sh', { timeout: 30_000 }, () => {
  // Windows has no owner / group / others bits: checked in CI (Linux)
  it.skipIf(windows)('keeps the copy readable by the shop user only', () => {
    expect(run().status).toBe(0)
    const dir = at('backups', copies()[0]!)
    for (const p of [dir, path.join(dir, 'shop.db'), path.join(dir, 'media.tar.gz')])
      expect(statSync(p).mode & 0o077).toBe(0)
  })

  it('makes a whole copy and names it on the last line (update.sh shows it)', () => {
    const r = run()
    expect(r.stderr).toBe('')
    expect(r.status).toBe(0)
    const [name] = copies()
    expect(name).toMatch(/^\d{4}-\d\d-\d\d_\d{6}$/)
    expect(r.stdout.trim().split('\n').at(-1)).toBe(`Backup: ${unix(at('backups', name))}`)
    expect(readdirSync(at('backups', name)).sort()).toEqual([
      'media.tar.gz',
      'review-photos.tar.gz',
      'shop.db',
    ])
  })

  it('many updates in one evening do not push the earlier days out', () => {
    const evening = Array.from(
      { length: 12 },
      (_, i) => `2026-12-21_2${String(i).padStart(5, '0')}`,
    )
    const nights = ['2026-12-18_033001', '2026-12-19_033001', '2026-12-20_033001']
    old(...nights, ...evening)
    expect(run().status).toBe(0)
    const left = copies()
    expect(left).toEqual(expect.arrayContaining(nights))
    // The new copy + the newest 4 of the evening = the last 5
    expect(left.filter((n) => n.startsWith('2026-12-21'))).toEqual(evening.slice(-4))
    expect(left).toHaveLength(8)
  })

  it('keeps one copy a day for KEEP days', () => {
    old(...Array.from({ length: 9 }, (_, i) => `2026-11-0${i + 1}_033001`))
    expect(run({ KEEP: '4', KEEP_LAST: '2' }).status).toBe(0)
    expect(copies().slice(0, -1)).toEqual([
      '2026-11-07_033001',
      '2026-11-08_033001',
      '2026-11-09_033001',
    ])
  })

  it('leaves folders that are not its copies alone', () => {
    old('before-move', '2025-01-01', '2026-11-01_033001', '2026-11-02_033001')
    expect(run({ KEEP: '1', KEEP_LAST: '1' }).status).toBe(0)
    expect(copies().filter((n) => !/_\d{6}$/.test(n))).toEqual(['2025-01-01', 'before-move'])
    expect(copies()).toHaveLength(3)
  })

  it('a damaged database: fails, leaves no copy and deletes nothing', () => {
    old('2026-11-01_033001', '2026-11-02_033001')
    writeFileSync(at('app/shop.db'), 'BAD')
    const r = run({ KEEP: '1', KEEP_LAST: '1' })
    expect(r.status).toBe(1)
    expect(r.stderr).toContain('damaged')
    expect(copies()).toEqual(['2026-11-01_033001', '2026-11-02_033001'])
  })
})
