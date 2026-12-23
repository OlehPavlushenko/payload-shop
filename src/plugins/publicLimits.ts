// Puts the limits of lib/publicLimits.server on the collections anyone may write to: accounts, site messages, carts.
// Runs last: the form builder's and the ecommerce plugin's collections exist only after them.
import type { CollectionConfig, Plugin } from 'payload'

import {
  forgetLoginTries,
  limitAccounts,
  limitCarts,
  limitMessages,
} from '@/lib/publicLimits.server'

const HOOKS: Record<string, CollectionConfig['hooks']> = {
  users: { beforeOperation: [limitAccounts], afterLogin: [forgetLoginTries as never] },
  'form-submissions': { beforeOperation: [limitMessages] },
  carts: { beforeOperation: [limitCarts] },
}

export const publicLimits: Plugin = (config) => ({
  ...config,
  collections: (config.collections ?? []).map((c) => {
    const add = HOOKS[c.slug]
    if (!add) return c
    return {
      ...c,
      hooks: {
        ...c.hooks,
        beforeOperation: [...(add.beforeOperation ?? []), ...(c.hooks?.beforeOperation ?? [])],
        afterLogin: [...(c.hooks?.afterLogin ?? []), ...(add.afterLogin ?? [])],
      },
    }
  }),
})
