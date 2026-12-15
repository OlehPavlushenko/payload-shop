// A/B tests (lib/ab): the head script picks the same variant as abVariant for the same visitor, the split holds,
// ?ab=<n>b forces a variant, the exposed-tests cookie parses, and the chance / verdict behave at the edges.
import { describe, expect, it } from 'vitest'

import { abScript, abVariant, abVerdict, chanceBBetter, parseExposed, type AbLive } from '@/lib/ab'

/** Runs the head script against a fake document; returns what it decided and the CSS it added. */
function runScript(tests: AbLive[], cookie: string, search = '') {
  const attrs: Record<string, string> = {}
  const added: string[] = []
  const doc = {
    cookie,
    documentElement: {
      setAttribute: (k: string, v: string) => (attrs[k] = v),
      removeAttribute: (k: string) => delete attrs[k],
    },
    head: { appendChild: (n: { textContent: string }) => added.push(n.textContent) },
    createElement: () => ({ id: '', textContent: '' }),
  }
  const win: { __bhAb?: { id: string; v: Record<number, 'a' | 'b'>; forced: number } } = {}
  new Function('document', 'location', 'window', abScript(tests))(doc, { search }, win)
  return { state: win.__bhAb!, attrs, css: added.join('') }
}

describe('A/B tests', () => {
  const tests: AbLive[] = [
    { i: 7, p: ['/'], s: 50 },
    { i: 9, p: null, s: 30, t: 'card:framed' },
  ]

  it('the head script and abVariant agree', () => {
    for (let k = 0; k < 200; k++) {
      const id = `visitor${k}x`
      const { state } = runScript(tests, `bh-ab=${id}`)
      expect(state.id).toBe(id)
      for (const t of tests) expect(state.v[t.i]).toBe(abVariant(id, t))
    }
  })

  it('B gets about its share and its CSS / theme option', () => {
    let b = 0
    for (let k = 0; k < 2000; k++) if (abVariant(`v${k}abc`, { i: 9, s: 30 }) === 'b') b++
    expect(b / 2000).toBeGreaterThan(0.26)
    expect(b / 2000).toBeLessThan(0.34)
    const { attrs, css } = runScript(tests, 'bh-ab=zzzzzz', '?ab=9b&ab=7b')
    expect(attrs['data-card']).toBe('framed')
    expect(css).toContain('[data-ab="9:b"]{display:block!important}')
  })

  it('?ab=<n>a|b forces the variant and marks it', () => {
    const { state, css } = runScript(tests, 'bh-ab=abcdefgh', '?ab=7b')
    expect(state.v[7]).toBe('b')
    expect(state.forced).toBe(7)
    expect(css).toContain('[data-ab="7:a"]{display:none!important}')
    expect(runScript(tests, 'bh-ab=abcdefgh', '?ab=7a').state.v[7]).toBe('a')
  })

  it('a new visitor gets an id', () => {
    const { state } = runScript(tests, '')
    expect(state.id).toMatch(/^[a-z0-9]{6,20}$/)
  })

  it('exposed cookie', () => {
    expect(parseExposed('12b.15a.x.9c')).toEqual([
      [12, 'b'],
      [15, 'a'],
    ])
    expect(parseExposed(null)).toEqual([])
  })

  it('chance and verdict', () => {
    expect(chanceBBetter({ n: 1000, x: 30 }, { n: 1000, x: 60 })).toBeGreaterThan(0.99)
    expect(chanceBBetter({ n: 1000, x: 60 }, { n: 1000, x: 30 })).toBeLessThan(0.01)
    expect(Math.abs(chanceBBetter({ n: 500, x: 25 }, { n: 500, x: 25 }) - 0.5)).toBeLessThan(0.01)
    expect(abVerdict(3, { n: 1000, x: 30 }, { n: 1000, x: 60 }, 0.999).kind).toBe('early')
    expect(abVerdict(20, { n: 1000, x: 30 }, { n: 1000, x: 60 }, 0.999).kind).toBe('b')
    expect(abVerdict(20, { n: 1000, x: 60 }, { n: 1000, x: 30 }, 0.001).kind).toBe('a')
    expect(abVerdict(20, { n: 1000, x: 40 }, { n: 1000, x: 42 }, 0.6).kind).toBe('same')
  })
})
