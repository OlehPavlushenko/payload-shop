// @vitest-environment node
// Integration test (vitest, `pnpm test:int`): lib/stock.server — the process-wide queue runs jobs one after another
// (a slow checkout and a cancel never interleave), takeStock sums repeated lines, never goes below 0 and alerts the
// managers once when a product crosses LOW_STOCK, returnStock puts goods back. A fake Payload (an in-memory table)
// and a mocked lib/notify.server; no database.
import { describe, expect, it, vi } from 'vitest'

const sent: { event: string; title: string }[] = []
vi.mock('@/lib/notify.server', () => ({
  notify: async (_p: unknown, event: string, a: { title: string; lines: [string, string][] }) => {
    sent.push({ event, title: `${a.title}: ${a.lines[0][1]}` })
  },
}))

const { oneAtATime, returnStock, takeStock } = await import('@/lib/stock.server')

function fakePayload(
  rows: Record<
    string,
    { inventory: number; title: string; product?: { id: number; title: string } }
  >,
) {
  const log: string[] = []
  return {
    rows,
    log,
    logger: { error: (m: string) => log.push(m) },
    findByID: async ({ collection, id }: { collection: string; id: number }) => {
      await new Promise((r) => setTimeout(r, 5))
      const row = rows[`${collection}/${id}`]
      if (!row) throw new Error('not found')
      return { ...row }
    },
    update: async ({
      collection,
      id,
      data,
    }: {
      collection: string
      id: number
      data: { inventory: number }
    }) => {
      await new Promise((r) => setTimeout(r, 5))
      rows[`${collection}/${id}`].inventory = data.inventory
      log.push(`${collection}/${id}=${data.inventory}`)
    },
  }
}

describe('oneAtATime', () => {
  it('runs jobs in order without overlap, an error does not stop the next', async () => {
    const steps: string[] = []
    const job =
      (name: string, ms: number, fail = false) =>
      async () => {
        steps.push(`${name}:start`)
        await new Promise((r) => setTimeout(r, ms))
        steps.push(`${name}:end`)
        if (fail) throw new Error(name)
        return name
      }
    const a = oneAtATime(job('a', 30))
    const b = oneAtATime(job('b', 1, true))
    const c = oneAtATime(job('c', 1))
    await expect(a).resolves.toBe('a')
    await expect(b).rejects.toThrow('b')
    await expect(c).resolves.toBe('c')
    expect(steps).toEqual(['a:start', 'a:end', 'b:start', 'b:end', 'c:start', 'c:end'])
  })
})

describe('takeStock / returnStock', () => {
  it('sums lines, stops at 0 and alerts once when crossing the low mark', async () => {
    sent.length = 0
    const p = fakePayload({
      'products/1': { inventory: 7, title: 'Крем' },
      'variants/9': { inventory: 1, title: '50 мл', product: { id: 2, title: 'Олія' } },
    })
    await oneAtATime(() =>
      takeStock(p as never, [
        { collection: 'products', id: 1, qty: 1 },
        { collection: 'products', id: 1, qty: 2 },
        { collection: 'variants', id: 9, qty: 3 },
      ]),
    )
    expect(p.rows['products/1'].inventory).toBe(4)
    expect(p.rows['variants/9'].inventory).toBe(0)
    await new Promise((r) => setTimeout(r, 0))
    // The variant was already low (1 ≤ 5): no second alert for it; the product crossed 7 → 4
    expect(sent).toEqual([{ event: 'lowStock', title: '⚠️ Товар закінчується: Крем' }])
  })

  it('a cancel queued during a checkout does not lose either change', async () => {
    const p = fakePayload({ 'products/1': { inventory: 10, title: 'Крем' } })
    const checkout = oneAtATime(() =>
      takeStock(p as never, [{ collection: 'products', id: 1, qty: 3 }]),
    )
    const cancel = returnStock(p as never, [{ collection: 'products', id: 1, qty: 2 }])
    await Promise.all([checkout, cancel])
    expect(p.rows['products/1'].inventory).toBe(9)
  })

  it('a missing product is logged, the rest still change', async () => {
    const p = fakePayload({ 'products/1': { inventory: 2, title: 'Крем' } })
    await returnStock(p as never, [
      { collection: 'products', id: 404, qty: 1 },
      { collection: 'products', id: 1, qty: 1 },
    ])
    expect(p.rows['products/1'].inventory).toBe(3)
    expect(p.log.some((l) => l.includes('products/404'))).toBe(true)
  })
})
