// `pnpm prune`: runs the data clean-up now (lib/retention.server — old guest carts, unfinished checkouts, chats,
// form submissions, product stats past their time) and prints what was removed. The server also runs it nightly.
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { pruneOldData } from '../src/lib/retention.server'

const payload = await getPayload({ config: configPromise })
console.log(await pruneOldData(payload))
process.exit(0)
