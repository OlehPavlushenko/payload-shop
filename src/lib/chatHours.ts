// The site chat's working hours (Footer global → contact button → chat): whether managers work now, in Kyiv time.
// Plain TypeScript, shared by the chat window (components/Chat) and the server (lib/chat.server).
import { KYIV_TZ } from '@/lib/dates'

export type ChatHours = { from: number; to: number; days: string[] }

export function workingNow(s: ChatHours, at = new Date()) {
  const kyiv = new Date(at.toLocaleString('en-US', { timeZone: KYIV_TZ }))
  const h = kyiv.getHours() + kyiv.getMinutes() / 60
  return s.days.includes(String(kyiv.getDay())) && h >= s.from && h < s.to
}
