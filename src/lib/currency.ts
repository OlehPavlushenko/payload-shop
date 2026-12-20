// Shop currency: Ukrainian hryvnia (UAH). Shared by the ecommerce plugin (server, src/plugins)
// and the EcommerceProvider (client, src/providers), plus a price formatter for the storefront.
// Prices are stored in kopecks (decimals: 2), like the plugin expects. Uses the plugin's Currency type.
import type { CurrenciesConfig, Currency } from '@payloadcms/plugin-ecommerce/types'

export const UAH: Currency = {
  code: 'UAH',
  decimals: 2,
  label: 'Гривня',
  symbol: '₴',
}

export const currenciesConfig: CurrenciesConfig = {
  defaultCurrency: 'UAH',
  supportedCurrencies: [UAH],
}

const whole = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 })
const withKopecks = new Intl.NumberFormat('uk-UA', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
})

/** 1500 (hryvnias, a filter's bound) → "1 500", for a range «500–1 500 ₴». */
export const hryvnias = (amount: number) => whole.format(amount)

/** 125000 (kopecks) → "1 250 ₴"; 125050 → "1 250,50 ₴". */
export function formatUAH(amountInKopecks: number): string {
  const value = amountInKopecks / 100
  const text = Number.isInteger(value) ? whole.format(value) : withKopecks.format(value)
  // A no-break space keeps the sign on the same line as the amount.
  return `${text} ₴`
}
