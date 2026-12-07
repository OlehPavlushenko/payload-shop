// /indexnow-key.txt: the IndexNow key as plain text, so Bing can check the shop's pings really come from this site
// (lib/indexNow.server sends keyLocation pointing here). Not a secret: a hash derived from PAYLOAD_SECRET.
import { indexNowKey } from '@/lib/indexNow.server'

export const dynamic = 'force-dynamic'

export function GET() {
  return new Response(indexNowKey(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
