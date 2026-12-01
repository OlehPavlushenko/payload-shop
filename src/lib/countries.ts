// Countries for addresses (shop delivers mainly within Ukraine). Used by the ecommerce plugin's
// addresses config (src/plugins) and the storefront AddressForm. Uses the plugin's CountryType.
import type { CountryType } from '@payloadcms/plugin-ecommerce/types'

export const DEFAULT_COUNTRY = 'UA'

export const supportedCountries: CountryType[] = [
  { label: 'Україна', value: 'UA' },
  { label: 'Польща', value: 'PL' },
  { label: 'Молдова', value: 'MD' },
  { label: 'Румунія', value: 'RO' },
  { label: 'Словаччина', value: 'SK' },
  { label: 'Чехія', value: 'CZ' },
  { label: 'Німеччина', value: 'DE' },
  { label: 'Велика Британія', value: 'GB' },
  { label: 'США', value: 'US' },
  { label: 'Канада', value: 'CA' },
]
