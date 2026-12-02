// Temporary: a throwaway admin for screenshots. Deleted after use.
import { getPayload } from 'payload'
import config from '@payload-config'
const payload = await getPayload({ config })
await payload.delete({ collection: 'users', where: { email: { equals: 'shots@shop.local' } } })
if (process.argv[2] === 'up') await payload.create({ collection: 'users', data: { email: 'shots@shop.local', password: 'shots-temp-123', name: 'Shots', roles: ['admin'] } as never })
console.log('done', process.argv[2])
process.exit(0)
