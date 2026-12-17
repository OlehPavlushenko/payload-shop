// Code-style guard (.claude/skills/code-style §1): a 'use client' file never imports a server module (*.server, or a
// node: built-in) — secrets and Payload must not reach the browser bundle. Reads the source files; vitest.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory())
      return name === 'node_modules' || name === 'active' ? [] : files(path)
    return /\.(ts|tsx)$/.test(name) ? [path] : []
  })

const SERVER_IMPORT = /^\s*import\s+(?!type\b)[^'"]*['"]([^'"]*\.server|node:[^'"]+)['"]/gm

describe('client files', () => {
  it('never import server modules', () => {
    const bad: string[] = []
    for (const file of files('src')) {
      const text = readFileSync(file, 'utf8')
      if (!/^\s*(\/\/[^\n]*\n\s*)*['"]use client['"]/.test(text)) continue
      for (const m of text.matchAll(SERVER_IMPORT)) bad.push(`${file}: ${m[1]}`)
    }
    expect(bad).toEqual([])
    // reads every file under src: on a busy disk (a smoke build beside it) it outgrew vitest's 5 s
  }, 30_000)
})
