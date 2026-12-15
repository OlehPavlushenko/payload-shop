// Demo gift certificates to try «Маю сертифікат» at checkout, called by scripts/seed-demo.ts; re-runnable (found
// by code, the balance reset to the face value): GIFT-TEST-0500 (500 ₴), GIFT-TEST-1000 (1000 ₴), GIFT-TEST-3000
// (3000 ₴, more than most orders: the rest stays on it). Amounts in kopecks. Payload Local API.
import type { Payload } from 'payload'

const CARDS = [
  { code: 'GIFT-TEST-0500', uah: 500 },
  { code: 'GIFT-TEST-1000', uah: 1000 },
  { code: 'GIFT-TEST-3000', uah: 3000 },
]

export async function seedDemoGiftCards(payload: Payload): Promise<string> {
  for (const c of CARDS) {
    const data = {
      code: c.code,
      status: 'active' as const,
      initial: c.uah * 100,
      balance: c.uah * 100,
      recipientName: 'Тест',
      uses: [],
    }
    const found = await payload.find({
      collection: 'gift-cards',
      where: { code: { equals: c.code } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    if (found.docs[0])
      await payload.update({
        collection: 'gift-cards',
        id: found.docs[0].id,
        data,
        overrideAccess: true,
      })
    else await payload.create({ collection: 'gift-cards', data, overrideAccess: true })
  }
  return `demo gift cards: ${CARDS.map((c) => c.code).join(', ')}`
}
