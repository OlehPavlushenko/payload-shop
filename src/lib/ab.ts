// A/B tests («Експерименти», app «abTests», collections/AbTests): what the browser and the server share. A visitor
// gets a random id once (cookie bh-ab, set by the head script before the first paint); the variant of each running test
// is a hash of that id and the test's number, so it never changes between pages or visits and needs no server state.
// The head script (abScript, app/(app)/layout.tsx) shows the variant's sections (and moves the gap a flush / band
// section gives the next one past the hidden copy, see globals.css) and applies a theme option before anything is painted — the cached HTML holds both variants, so pages stay static. Pages a test runs on mark the
// visitor as «exposed» (cookie bh-abx «12b.15a»): the counters (lib/analytics → /next/track → ab-stats) and the order
// (orders.ab, /next/checkout) only count exposed visitors. ?ab=12b on any page shows a variant without counting it.
// Results: abVerdict (Bayesian chance that B beats A on the goal, normal approximation of two Beta posteriors).
// Plain TypeScript, safe in the browser.

export const AB_COOKIE = 'bh-ab'
export const ABX_COOKIE = 'bh-abx'

/** A running test as the storefront needs it (embedded in the head script, so short keys). */
export type AbLive = {
  /** The test's number */
  i: number
  /** Pages it runs on (exact paths); null = every page (a theme test) */
  p: string[] | null
  /** Share of visitors in B, % */
  s: number
  /** Theme option for B: «card:framed», «header:default» (= the attribute removed) */
  t?: string
}

export type AbGoal = 'order' | 'checkout' | 'cart'
export const AB_GOALS: Record<AbGoal, string> = {
  order: 'Замовлення',
  checkout: 'Перехід до оформлення',
  cart: 'Додавання в кошик',
}

export type AbStatus = 'draft' | 'running' | 'stopped' | 'done'
export const AB_STATUS: Record<AbStatus, { label: string; tone: string }> = {
  draft: { label: 'Чернетка', tone: 'muted' },
  running: { label: 'Іде', tone: 'good' },
  stopped: { label: 'На паузі', tone: 'warn' },
  done: { label: 'Завершено', tone: 'muted' },
}

/** Theme options a test can try as B (lib/theme THEME_ATTRS); «default» = the shop's look without the option. */
export const AB_THEME_OPTIONS: { value: string; label: string }[] = [
  { value: 'header:centered', label: 'Шапка: логотип по центру' },
  { value: 'header:default', label: 'Шапка: логотип ліворуч' },
  { value: 'card:framed', label: 'Картка товару: у рамці' },
  { value: 'card:centered', label: 'Картка товару: текст по центру' },
  { value: 'card:default', label: 'Картка товару: без рамки' },
  { value: 'product:reverse', label: 'Сторінка товару: фото праворуч' },
  { value: 'product:even', label: 'Сторінка товару: дві рівні колонки' },
  { value: 'product:default', label: 'Сторінка товару: фото ліворуч, широкі' },
  { value: 'footer:dark', label: 'Підвал: темний' },
  { value: 'footer:default', label: 'Підвал: світлий' },
]

/** FNV-1a of «<visitor>:<test>» → 0…99. The head script repeats it in plain JS (abScript). */
export function abBucket(visitor: string, test: number): number {
  const s = `${visitor}:${test}`
  let h = 2166136261
  for (let k = 0; k < s.length; k++) {
    h ^= s.charCodeAt(k)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) % 100
}

export const abVariant = (visitor: string, t: Pick<AbLive, 'i' | 's'>): 'a' | 'b' =>
  abBucket(visitor, t.i) < t.s ? 'b' : 'a'

/** «12b.15a» → [[12,'b'], [15,'a']] (the exposed tests; junk dropped). */
export function parseExposed(raw: string | null | undefined): [number, 'a' | 'b'][] {
  return String(raw ?? '')
    .split('.')
    .map((x) => /^(\d{1,9})([ab])$/.exec(x))
    .filter((m): m is RegExpExecArray => !!m)
    .map((m) => [Number(m[1]), m[2] as 'a' | 'b'])
}

export const cookieOf = (cookie: string | null | undefined, name: string) =>
  new RegExp(`(?:^|;\\s*)${name}=([^;]*)`).exec(cookie ?? '')?.[1] ?? null

/**
 * The head script: the visitor id, the variant of each running test, the CSS that shows B's sections and hides A's,
 * B's theme option on <html>, ?ab=<n><a|b> to look at a variant. Inside a frame (the admin's theme editor and page
 * builder previews) it is A unless ?ab forces one, so the owner edits the page buyers mostly see. Exposure and counting are left to components/AbTrack
 * (client navigation never re-runs this script). JSON of the tests only — numbers and fixed option strings.
 */
export function abScript(tests: AbLive[]): string {
  const data = JSON.stringify(
    tests.map((t) => ({ i: t.i, s: t.s, ...(t.t ? { t: t.t } : {}) })),
  ).replace(/</g, '\\u003c')
  return `(function(){try{var T=${data},d=document,h=d.documentElement,m=/(?:^|;\\s*)${AB_COOKIE}=([a-z0-9]{6,20})/.exec(d.cookie),id=m?m[1]:'';if(!id){id=Math.random().toString(36).slice(2,12)+Date.now().toString(36).slice(-4);d.cookie='${AB_COOKIE}='+id+';path=/;max-age=31536000;samesite=lax'}var f=/[?&]ab=(\\d+)([ab])/.exec(location.search),fr=window.self!==window.top,css='',seen={};T.forEach(function(t){var s=id+':'+t.i,x=2166136261;for(var k=0;k<s.length;k++){x^=s.charCodeAt(k);x=Math.imul(x,16777619)}var v=((x>>>0)%100)<t.s?'b':'a';if(f&&+f[1]===t.i)v=f[2];else if(fr)v='a';seen[t.i]=v;if(v==='b'){var F=':is(.sec--band,.sec--flush)+[data-ab="'+t.i+':',N='+.sec:not(.sec--band,.sec--flush){padding-top:';css+='[data-ab="'+t.i+':a"]{display:none!important}[data-ab="'+t.i+':b"]{display:block!important}'+F+'b"]:not(.sec--band,.sec--flush)'+N+'0}'+F+'a"]'+N+'var(--section-gap)}';if(t.t){var kv=t.t.split(':');if(kv[1]==='default')h.removeAttribute('data-'+kv[0]);else h.setAttribute('data-'+kv[0],kv[1])}}});window.__bhAb={id:id,v:seen,forced:f?+f[1]:0};if(css){var st=d.createElement('style');st.id='ab-css';st.textContent=css;d.head.appendChild(st)}}catch(e){}})()`
}

/** Standard normal CDF (Zelen & Severo), enough for a «chance B is better». */
function phi(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const p =
    0.3989423 *
    Math.exp((-z * z) / 2) *
    t *
    (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))))
  return z > 0 ? 1 - p : p
}

/** The chance that B's rate is higher than A's: Beta(1+x, 1+n−x) posteriors, normal approximation. */
export function chanceBBetter(a: { n: number; x: number }, b: { n: number; x: number }): number {
  const post = ({ n, x }: { n: number; x: number }) => {
    const al = 1 + x
    const be = 1 + Math.max(0, n - x)
    const mean = al / (al + be)
    const varr = (al * be) / ((al + be) ** 2 * (al + be + 1))
    return { mean, varr }
  }
  const pa = post(a)
  const pb = post(b)
  const sd = Math.sqrt(pa.varr + pb.varr)
  return sd > 0 ? phi((pb.mean - pa.mean) / sd) : 0.5
}

/** Minimums before a verdict: two weeks (weekdays and weekends both), enough visitors and goal events per variant. */
export const AB_MIN = { days: 14, visitors: 200, goals: 30 }

export type AbVerdict = { kind: 'early' | 'b' | 'a' | 'same'; text: string }

export function abVerdict(
  days: number,
  a: { n: number; x: number },
  b: { n: number; x: number },
  chance: number,
): AbVerdict {
  const left: string[] = []
  if (days < AB_MIN.days) left.push(`ще ${AB_MIN.days - days} дн.`)
  const n = Math.min(a.n, b.n)
  const x = Math.min(a.x, b.x)
  if (n < AB_MIN.visitors)
    left.push(`≥ ${AB_MIN.visitors} відвідувачів у кожному варіанті (зараз ${n})`)
  if (x < AB_MIN.goals) left.push(`≥ ${AB_MIN.goals} цільових дій у кожному (зараз ${x})`)
  if (left.length)
    return { kind: 'early', text: `Зарано робити висновок: потрібно ${left.join(', ')}.` }
  if (chance >= 0.95)
    return {
      kind: 'b',
      text: `B краще з імовірністю ${Math.round(chance * 100)}% — можна застосувати B.`,
    }
  if (chance <= 0.05)
    return {
      kind: 'a',
      text: `A краще з імовірністю ${Math.round((1 - chance) * 100)}% — залиште A.`,
    }
  return {
    kind: 'same',
    text: `Різниці не видно (шанс, що B краще, — ${Math.round(chance * 100)}%). Можна залишити A або чекати далі.`,
  }
}
