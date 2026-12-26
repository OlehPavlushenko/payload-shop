// «План блогу», the pure rules (shared by the job lib/blog/plan.server, the page components/admin/BlogPlan and
// tests/int/blogPlan): when the next draft is due, and whether two topics ask the same thing.
import { kyivDay } from '@/lib/dates'

export const RHYTHMS = [
  { value: '1', label: '1 стаття на тиждень' },
  { value: '2', label: '2 статті на тиждень' },
]
/** Unread drafts at which the robot stops writing new ones. */
export const MAX_WAITING = 3

/** The hour the job starts (src/jobTasks, the server's clock). */
export const RUN_HOUR = 9

const DAY = 86_400_000
const dayNumber = (d: Date) => Date.parse(`${kyivDay(d)}T00:00:00Z`) / DAY
/** 1 January 1970 was a Thursday; 0 = Sunday. */
const weekday = (n: number) => (n + 4) % 7

/** The Kyiv day (YYYY-MM-DD) of the next draft: a week (or 3 days) after the last one, today if late, never at the
 *  weekend — nobody is there to read it. */
export function nextDraftDay(perWeek: string | null | undefined, last: Date | null, now: Date) {
  const today = dayNumber(now)
  let n = last ? Math.max(today, dayNumber(last) + (perWeek === '2' ? 3 : 7)) : today
  while (weekday(n) === 0 || weekday(n) === 6) n++
  return new Date(n * DAY).toISOString().slice(0, 10)
}

const STOP = new Set(
  'як що чи та і й для на у в з із до від про це який яка яке які коли чому де скільки можна треба потрібно краще'.split(
    ' ',
  ),
)
const stems = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((w) => w && !STOP.has(w))
      // Word endings change with the case («іграшки» / «іграшок»): the first 5 letters tell the word
      .map((w) => w.slice(0, 5)),
  )

/** The same day as the page tells it: this morning's run is over, so the next one is tomorrow at the earliest. */
export const nextDraftDayShown = (
  perWeek: string | null | undefined,
  last: Date | null,
  now: Date,
) => nextDraftDay(perWeek, last, now.getHours() < RUN_HOUR ? now : new Date(now.getTime() + DAY))

/** Two topics about the same thing: most of the shorter one's words are in the other. */
export function sameTopic(a: string, b: string): boolean {
  const [x, y] = [stems(a), stems(b)].sort((p, q) => p.size - q.size)
  if (!x.size) return false
  let common = 0
  for (const w of x) if (y.has(w)) common++
  // A short topic inside a long one is not a repeat («Сортер» / «Який сортер обрати дитині в 2 роки»)
  return common / x.size >= 0.75 && x.size / y.size >= 0.6
}
