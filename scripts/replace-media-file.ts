// `pnpm media:replace <filename in Медіа> <new file> [<filename> <file> …]`: puts a new picture into an existing Media
// document (same id, alt and every link to it — hero slides, blocks, products), e.g. a retouched or recoloured slide.
// Payload stores the new file under its own name, so old resized copies are never served for it, and DELETES the old
// file from public/media — copy it somewhere first (data/…) to be able to go back. Then asks the running storefront to drop its caches
// (POST /next/revalidate with PAYLOAD_SECRET). Local API, through `payload run`.
import configPromise from '@payload-config'
import fs from 'node:fs'
import path from 'node:path'
import { getPayload } from 'payload'

const args = process.argv.slice(2).filter((a) => !a.endsWith('replace-media-file.ts'))
if (args.length < 2 || args.length % 2) {
  console.error('Usage: pnpm media:replace <filename in Медіа> <new file> [...]')
  process.exit(1)
}

const payload = await getPayload({ config: configPromise })
for (let i = 0; i < args.length; i += 2) {
  const [name, file] = [args[i], path.resolve(args[i + 1])]
  if (!fs.existsSync(file)) {
    console.error(`${file}: no such file`)
    continue
  }
  const { docs } = await payload.find({
    collection: 'media',
    where: { filename: { equals: name } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const doc = docs[0]
  if (!doc) {
    console.error(`${name}: not in Медіа`)
    continue
  }
  const updated = await payload.update({
    collection: 'media',
    id: doc.id,
    filePath: file,
    data: {},
    overrideAccess: true,
  })
  console.log(`${name} (#${doc.id}) → ${updated.filename} ${updated.width}×${updated.height}`)
}

try {
  await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'}/next/revalidate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-revalidate-secret': process.env.PAYLOAD_SECRET ?? '',
    },
    body: JSON.stringify({ paths: ['/'] }),
  })
} catch {
  // server not running
}
process.exit(0)
