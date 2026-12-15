// Reads the «Доступ до магазину» global (closed / «Режим демо» hideFromSearch / password) on the server (Local API, overrideAccess: the password is admin-only), for
// the /next/store-access routes, the /coming-soon page, robots.txt, the sitemap and the admin dashboard banner.
// Uses lib/storeAccess for the password version.
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { passwordVersion } from './storeAccess'

export type StoreAccessState = {
  closed: boolean
  /** «Режим демо»: open to everyone, hidden from search engines (noindex, empty sitemap) */
  hideFromSearch: boolean
  password: string
  version: string
  heading: string
  text: string
  opensAt: string | null
  notifyForm: boolean
}

export async function getStoreAccess(): Promise<StoreAccessState> {
  const payload = await getPayload({ config: configPromise })
  const g = (await payload
    .findGlobal({ slug: 'store-access', depth: 0, overrideAccess: true })
    .catch(() => null)) as {
    closed?: boolean | null
    hideFromSearch?: boolean | null
    password?: string | null
    heading?: string | null
    text?: string | null
    opensAt?: string | null
    notifyForm?: boolean | null
  } | null
  const password = (g?.password ?? '').trim()
  return {
    closed: !!g?.closed,
    hideFromSearch: !!g?.hideFromSearch,
    password,
    version: await passwordVersion(password),
    heading: g?.heading || 'Скоро відкриття',
    text: g?.text || '',
    opensAt: g?.opensAt || null,
    notifyForm: g?.notifyForm !== false,
  }
}
