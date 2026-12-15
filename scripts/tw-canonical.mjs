// Rewrites Tailwind classes in src to their canonical form (what the Tailwind IntelliSense «suggestCanonicalClasses»
// hints ask for: rounded-[var(--radius)] → rounded-(--radius), basis-[14rem] → basis-56, [overflow-wrap:anywhere] →
// wrap-anywhere…), using Tailwind's own design system (tailwindcss __unstable__loadDesignSystem + canonicalizeCandidates,
// root font 16 px) loaded from src/app/(app)/globals.css. Every token inside a string literal of a .ts/.tsx file is
// tried; a replacement is kept only when the old and the new class produce the same CSS (selectors aside) in the
// Tailwind the site is BUILT with (the one @tailwindcss/postcss uses): a class only a newer installed version knows
// («@container-size», «scrollbar-none» in 4.3) is silently missing from the built CSS (2026-12-10: the drawn pictures
// of components/InfoVisual lost their container and blew up).
// Usage: node scripts/tw-canonical.mjs [--write]   (without --write: only lists what would change)
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { __unstable__loadDesignSystem } from 'tailwindcss'

const root = process.cwd()
const entry = resolve(root, 'src/app/(app)/globals.css')
const write = process.argv.includes('--write')

const sheets = {
  tailwindcss: resolve(root, 'node_modules/tailwindcss/index.css'),
  'tw-animate-css': resolve(root, 'node_modules/tw-animate-css/dist/tw-animate.css'),
}
const options = (twIndex) => ({
  base: dirname(entry),
  async loadStylesheet(id, base) {
    const path = id === 'tailwindcss' ? twIndex : (sheets[id] ?? resolve(base, id))
    return { path, base: dirname(path), content: readFileSync(path, 'utf8') }
  },
  async loadModule(id, base) {
    const path = /^[./]/.test(id)
      ? resolve(base, id)
      : createRequire(join(root, 'package.json')).resolve(id)
    const mod = await import(pathToFileURL(path).href)
    return { path, base: dirname(path), module: mod.default ?? mod }
  },
})
const buildLib = createRequire(
  createRequire(join(root, 'package.json')).resolve('@tailwindcss/postcss'),
)
  .resolve('tailwindcss')
  .replace(/lib\.js$/, 'lib.mjs')
const build = await (
  await import(pathToFileURL(buildLib).href)
).__unstable__loadDesignSystem(
  readFileSync(entry, 'utf8'),
  options(join(dirname(dirname(buildLib)), 'index.css')),
)
const ds = await __unstable__loadDesignSystem(readFileSync(entry, 'utf8'), {
  base: dirname(entry),
  async loadStylesheet(id, base) {
    const path = sheets[id] ?? resolve(base, id)
    return { path, base: dirname(path), content: readFileSync(path, 'utf8') }
  },
  async loadModule(id, base) {
    // A relative path (the @config file) or a package (a @plugin such as @tailwindcss/typography)
    const path = /^[./]/.test(id)
      ? resolve(base, id)
      : createRequire(join(root, 'package.json')).resolve(id)
    const mod = await import(pathToFileURL(path).href)
    return { path, base: dirname(path), module: mod.default ?? mod }
  },
})

const spacing = ds.resolveThemeValue('--spacing') // e.g. 0.25rem
const step = /^([\d.]+)rem$/.test(spacing ?? '') ? Number(spacing.slice(0, -3)) : null
// The declarations only; spacing steps and px written as rem so «calc(var(--spacing) * 56)» equals «14rem»
const cssOf = (c) => {
  const css = build.candidatesToCss([c])[0]
  if (css == null) return null
  let body = css
    .replace(/^[^{]*\{/, '{')
    .replace(/\s+/g, ' ')
    .trim()
  if (step)
    body = body.replace(
      /calc\(var\(--spacing\) \* (-?[\d.]+)\)/g,
      (m, n) => `${+(n * step).toFixed(4)}rem`,
    )
  body = body.replace(/(-?[\d.]+)px\b/g, (m, n) => `${+(n / 16).toFixed(4)}rem`)
  return body.replace(/(-?)0?\.(\d)/g, '$10.$2')
}
const cache = new Map()
function canonical(tok) {
  if (cache.has(tok)) return cache.get(tok)
  let out = tok
  if (/^[!a-z@\[\-*]/i.test(tok) && cssOf(tok) != null) {
    const [c] = ds.canonicalizeCandidates([tok], { rem: 16 })
    if (c && c !== tok && cssOf(c) === cssOf(tok)) out = c
  }
  cache.set(tok, out)
  return out
}

const files = []
const walk = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(tsx|ts)$/.test(n) && !/payload-types|importMap/.test(n)) files.push(p)
  }
}
walk(resolve(root, 'src'))
walk(resolve(root, 'clients'))

let total = 0
const seen = new Map()
for (const f of files) {
  const src = readFileSync(f, 'utf8')
  let changed = 0
  const fix = (body) =>
    body.replace(/[^\s]+/g, (tok) => {
      const c = canonical(tok)
      if (c !== tok) {
        changed++
        seen.set(`${tok} → ${c}`, (seen.get(`${tok} → ${c}`) ?? 0) + 1)
      }
      return c
    })
  // Each quote kind on its own: "…" and '…' within a line, `…` across lines
  const next = src
    .replace(/"([^"\n]*)"/g, (m, b) => `"${fix(b)}"`)
    .replace(/'([^'\n]*)'/g, (m, b) => `'${fix(b)}'`)
    .replace(/`([^`]*)`/g, (m, b) => `\`${fix(b)}\``)
  if (changed) {
    total += changed
    if (write) writeFileSync(f, next)
  }
}
for (const [k, n] of [...seen].sort((a, b) => b[1] - a[1])) console.log(String(n).padStart(4), k)
console.log(`${total} replacements in ${files.length} files${write ? ' (written)' : ' (dry run)'}`)
