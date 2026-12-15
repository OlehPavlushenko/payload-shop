// One-time registration of the shop's Google Cloud project in the Merchant API (Google refuses calls from an
// unregistered project with 401). Run by the developer after the service account was added to the shop's Merchant
// Center with Admin access: MERCHANT_ID=1234567890 DEVELOPER_EMAIL=you@gmail.com pnpm merchant:register
// (DEVELOPER_EMAIL: a person's Google account, not the service account — Google makes it the «API developer» contact;
// optional). Uses lib/merchant/api.server (key from GOOGLE_SERVICE_ACCOUNT_FILE / _JSON). docs/google-merchant.md.
import { merchantApi, serviceEmail } from '@/lib/merchant/api.server'

const merchantId = (process.env.MERCHANT_ID ?? '').replace(/\D/g, '')
const developerEmail = (process.env.DEVELOPER_EMAIL ?? '').trim()
if (!merchantId) {
  console.error('MERCHANT_ID=<число з Merchant Center> потрібен')
  process.exit(1)
}
if (!serviceEmail()) {
  console.error('Немає ключа сервісного акаунта: GOOGLE_SERVICE_ACCOUNT_FILE у .env')
  process.exit(1)
}
try {
  const r = await merchantApi(
    'POST',
    `/accounts/v1/accounts/${merchantId}/developerRegistration:registerGcp`,
    developerEmail ? { developerEmail } : {},
  )
  console.log('Зареєстровано:', JSON.stringify(r))
  console.log(
    'Google вмикає доступ протягом ~5 хвилин; далі — «Перевірити й підключити» в адмінці.',
  )
} catch (e) {
  console.error('Не вдалося:', (e as Error).message)
  process.exit(1)
}
process.exit(0)
