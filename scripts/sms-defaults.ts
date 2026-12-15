// `pnpm sms:defaults`: fills «SMS покупцям» (CheckoutSettings.sms) with the standard texts where they are empty, so the
// owner sees and edits real words instead of placeholders, and picks SendPulse when the saved service is TurboSMS
// without its key while the SendPulse keys are set (lib/sms.server providerKeySet). Re-runnable: a typed text or a
// working choice is never touched. Local API, through `payload run`.
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { providerKeySet, SMS_DEFAULTS, type SmsSettings } from '@/lib/sms.server'

const payload = await getPayload({ config: configPromise })
const settings = (await payload.findGlobal({
  slug: 'checkout-settings',
  depth: 0,
  overrideAccess: true,
})) as {
  sms?: SmsSettings & Record<string, unknown>
}
const sms = { ...(settings.sms ?? {}) }
const changed: string[] = []

if (sms.provider !== 'sendpulse' && !providerKeySet('turbosms') && providerKeySet('sendpulse')) {
  sms.provider = 'sendpulse'
  changed.push('сервіс → SendPulse')
}
for (const event of ['placed', 'shipped', 'cancelled'] as const) {
  const key = `${event}Text` as const
  if (!String(sms[key] ?? '').trim()) {
    sms[key] = SMS_DEFAULTS[event]
    changed.push(`текст «${event}»`)
  }
}

if (changed.length) {
  await payload.updateGlobal({
    slug: 'checkout-settings',
    overrideAccess: true,
    context: { disableRevalidate: true },
    data: { sms } as never,
  })
  console.log(`SMS: ${changed.join(', ')}`)
} else console.log('SMS: нічого змінювати')
process.exit(0)
