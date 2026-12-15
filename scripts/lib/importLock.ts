// One import at a time: the import scripts write the same SQLite tables, and two runs at once wipe each
// other's data. acquireImportLock() creates data/.import.lock with this process's id and removes it on exit;
// if the file exists and that process is still alive, the second import stops with a message.
// A lock left by a crashed run (dead pid) is taken over. Node fs/process only.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const LOCK = resolve('data/.import.lock')

function alive(pid: number) {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

export function acquireImportLock(name: string) {
  if (existsSync(LOCK)) {
    const [pidText, owner] = readFileSync(LOCK, 'utf8').split('\n')
    const pid = Number(pidText)
    if (pid && pid !== process.pid && alive(pid)) {
      console.error(
        `Another import is running (${owner ?? 'unknown'}, pid ${pid}). Wait for it to finish.`,
      )
      process.exit(2)
    }
  }
  mkdirSync(dirname(LOCK), { recursive: true })
  writeFileSync(LOCK, `${process.pid}\n${name}`)
  const release = () => {
    try {
      if (readFileSync(LOCK, 'utf8').startsWith(`${process.pid}\n`)) rmSync(LOCK)
    } catch {
      // already gone
    }
  }
  process.on('exit', release)
  process.on('SIGINT', () => process.exit(130))
  process.on('SIGTERM', () => process.exit(143))
}
