// The templates behind «Згенерувати» for the SEO fields (lib/seo/generate.server reads the document into a Ctx and
// asks the AI first): title (50–60 characters) and description (100–150) candidates per kind of page from its facts —
// name, brand, category, price, volume, rating, product count, sections, its own sentences —, the random pick within the
// limits that never repeats the current value, and the facts as lines for the AI. Pure functions; lib/plural.
import { pluralUk } from '@/lib/plural'

export const TITLE = { min: 50, max: 60 }
export const DESCRIPTION = { min: 100, max: 150 }

export const site = () => process.env.SITE_NAME || 'Магазин'
const GOODS: [string, string, string] = ['товар', 'товари', 'товарів']

export type Kind = 'product' | 'category' | 'brand' | 'post' | 'page' | 'home'
export type Ctx = {
  kind: Kind
  name: string
  brand?: string
  category?: string
  /** Whole hryvnias. */
  price?: number
  volume?: string
  rating?: { avg: number; count: number }
  count?: number
  minPrice?: number
  sections?: string[]
  sentences: string[]
  current: { title: string; description: string }
}

const uah = (n: number) =>
  new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 }).format(n).replace(/ /g, ' ')

/** «Купити еко-засіб…», but «Купити Anti-Age Code»: only Cyrillic common words go lower-case. */
const lcName = (s: string) => (/^[А-ЯІЇЄҐ][а-яіїєґ'’ -]/.test(s) ? lc(s) : s)
/** Lower-case the first letter unless the word is an acronym or a brand in caps («ANTI-AGE», «CHOICE»). */
const lc = (s: string) =>
  /^\p{Lu}[\p{Lu}\d-]/u.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1)
/** The full stop a lead needs (none after «…», «?» or «!»). */
const end = (s: string) => (/[…?!]$/.test(s) ? '' : '.')
const noDot = (s: string) => s.replace(/[.!…\s]+$/u, '')

const shuffle = <T>(a: T[]) =>
  a
    .map((v) => [Math.random(), v] as const)
    .sort((x, y) => x[0] - y[0])
    .map(([, v]) => v)
const inRange = (s: string, r: { min: number; max: number }) =>
  s.length >= r.min && s.length <= r.max

/** Cut at a word boundary to at most `max` characters. */
function cut(s: string, max: number) {
  if (s.length <= max) return s
  const part = s.slice(0, max + 1)
  const at = part.lastIndexOf(' ')
  return noDot(part.slice(0, at > max * 0.6 ? at : max))
    .replace(/[\s,:;|—–-]+$/u, '')
    .trim()
}

/** A random candidate within the range that differs from the current value; else the closest one. */
export function choose(
  candidates: string[],
  range: { min: number; max: number },
  current: string,
): string {
  const all = [...new Set(candidates.map((c) => c.replace(/\s+/g, ' ').trim()).filter(Boolean))]
  const fresh = all.filter((c) => c !== current)
  // Whole sentences beat ones cut with «…»
  const good = shuffle(fresh.filter((c) => inRange(c, range)))
  const whole = good.filter((c) => !c.includes('…'))
  if (whole.length || good.length) return (whole.length ? whole : good)[0]
  const dist = (c: string) =>
    c.length < range.min
      ? range.min - c.length
      : c.length > range.max
        ? (c.length - range.max) * 2
        : 0
  const sorted = (fresh.length ? fresh : all).sort((a, b) => dist(a) - dist(b))
  const best = sorted[0] ?? ''
  return best.length > range.max ? cut(best, range.max) : best
}

/** «Name — a phrase from the document's own text» cut to the title length (one per lead sentence). */
function phraseTitles(c: Ctx, sep: string, name = c.name): string[] {
  const has = (s: string) => s.toLowerCase().includes(c.name.toLowerCase())
  // The first two sentences: the product subtitle / intro, the category short description (later ones are FAQ-like)
  return c.sentences
    .slice(0, 2)
    .filter((s) => !has(s))
    .map((s) => {
      const room = TITLE.max - name.length - sep.length
      if (room < 15) return ''
      // Only a whole clause (up to the first comma / dash / colon), never a phrase cut mid-way
      const head = noDot(s.split(/\s[—–-]\s|[,:;(]/)[0].trim())
      const words = head.split(' ')
      const dangling = /^(з|із|зі|в|у|на|до|для|від|та|і|й|або|що|як|без|по|при|за)$/i.test(
        words[words.length - 1] ?? '',
      )
      return head.length >= 12 && head.length <= room && words.length >= 2 && !dangling
        ? `${name}${sep}${lc(head)}`
        : ''
    })
    .filter(Boolean)
}

export function titleCandidates(c: Ctx): string[] {
  const n = c.name
  const S = site()
  const price = c.price ? `${uah(c.price)} ₴` : ''
  switch (c.kind) {
    case 'product':
      return [
        price && `${n} — купити за ${price}`,
        price && `${n}: ціна ${price}, доставка по Україні`,
        price && `${n} — ціна ${price} | ${S}`,
        `${n}${c.brand ? ` ${c.brand}` : ''} — ціна, відгуки, доставка`,
        `Купити ${lcName(n)} — ${S}`,
        `Купити ${lcName(n)} з доставкою по Україні`,
        `${n}${c.brand ? ` ${c.brand}` : ''} — купити онлайн | ${S}`,
        `${n}${c.volume ? `, ${c.volume}` : ''}: ціна, склад, відгуки | ${S}`,
        c.category && `${n} — ${lc(c.category)} | купити в ${S}`,
        ...phraseTitles(c, ' — '),
        `${n} — купити онлайн | ${S}`,
        `${n}${c.volume ? `, ${c.volume}` : ''} — купити в Україні`,
        `${n}: склад, відгуки, ціна`,
        `${n} | ${S}`,
        c.category && `${n} | ${c.category} | ${S}`,
        c.category && `${n} — ${lc(c.category)} з доставкою`,
        c.brand && `${n} від ${c.brand} — купити онлайн`,
        c.brand && `${c.brand} ${n}: ціна та відгуки`,
        c.volume && `${n}, ${c.volume} — ціна та склад`,
        n,
      ].filter(Boolean) as string[]
    case 'category':
    case 'brand': {
      const from = c.minPrice ? ` від ${uah(c.minPrice)} ₴` : ''
      const cnt = c.count ? `${c.count} ${pluralUk(c.count, GOODS)}` : ''
      return [
        `${n} — купити в інтернет-магазині ${S}`,
        `${n} — ціни, відгуки, доставка по Україні`,
        `${n} з доставкою по Україні | ${S}`,
        `${n}: ціни${from}, доставка по Україні`,
        cnt && `${n}: ${cnt}${from} | ${S}`,
        `${n} — каталог, ціни та відгуки | ${S}`,
        c.kind === 'brand'
          ? `Продукція ${n}: ціни та відгуки | ${S}`
          : `${n} — купити онлайн за вигідною ціною`,
        c.kind === 'brand'
          ? `${n} — уся продукція бренду з доставкою`
          : `${n}: найкращі товари з доставкою`,
        `${n} | ${S}`,
        `${n} — інтернет-магазин ${S}`,
        `${n}: ціни, відгуки й доставка по Україні`,
        c.kind === 'brand'
          ? `${n}: усі товари бренду, ціни й відгуки | ${S}`
          : `${n}: усі товари, ціни й відгуки | ${S}`,
        ...phraseTitles(c, ': '),
      ].filter(Boolean) as string[]
    }
    case 'post':
      return [n, `${n} | Блог ${S}`, `${n} — блог ${S}`, `${n}: поради та досвід`, `${n} | ${S}`]
    case 'home': {
      const sec = (c.sections ?? []).map(lc)
      return [
        sec.length ? `${S}: ${sec.slice(0, 3).join(', ')}` : '',
        sec.length ? `${S} — ${sec.slice(0, 3).join(', ')}` : '',
        sec.length ? `${S} — інтернет-магазин: ${sec.slice(0, 2).join(' й ')}` : '',
        `${S} — інтернет-магазин з доставкою по Україні`,
        `Інтернет-магазин ${S}: доставка по Україні`,
      ].filter(Boolean)
    }
    default:
      return [
        `${n} | ${S}`,
        `${n} — інтернет-магазин ${S}`,
        `${n} — ${S}`,
        `${n} | Інтернет-магазин ${S}`,
        `${n} — інтернет-магазин ${S}: доставка по Україні`,
        `${n} — ${S}: оплата й доставка по Україні`,
      ]
  }
}

/** Description templates: a fixed tail and a lead sentence cut to the room left. */
export function descriptionCandidates(c: Ctx): string[] {
  const n = c.name
  const S = site()
  const price = c.price ? `${uah(c.price)} ₴` : ''
  const s4 = c.sentences.slice(0, 4)
  // Single sentences and two neighbours together (short sentences alone stay under 100 characters)
  const pairs = s4
    .slice(0, -1)
    .map((s, i) => `${s}${/[.!?…]$/.test(s) ? '' : '.'} ${s4[i + 1]}`)
    .filter((p) => p.length <= DESCRIPTION.max - 10)
  const leads = s4.length ? shuffle([...s4, ...pairs]) : ['']
  const out: string[] = []
  const fit = (build: (lead: string) => string, lead: string) => {
    const room = DESCRIPTION.max - build('').length
    if (room < 20) return
    const l = lead.length <= room ? lead : `${cut(lead, room - 1)}…`
    if (l) out.push(build(l))
  }
  for (const lead of leads) {
    const L = noDot(lead)
    // «Name: …» only when the lead doesn't name it again («Здоров’я: розділ «Здоров’я»…»)
    const named = L.toLowerCase().includes(n.toLowerCase())
    switch (c.kind) {
      case 'product': {
        const rate = c.rating
          ? ` ★ ${c.rating.avg.toFixed(1).replace('.', ',')} (${c.rating.count} ${pluralUk(c.rating.count, ['відгук', 'відгуки', 'відгуків'])}).`
          : ''
        fit((l) => `${l}${end(l)}${price ? ` Ціна ${price}.` : ''} Доставка по Україні.`, L)
        if (!named)
          fit(
            (l) =>
              `${n}${c.brand ? ` від ${c.brand}` : ''}: ${lc(l)}${end(l)}${price ? ` Ціна ${price}.` : ''}`,
            L,
          )
        if (price && !named) fit((l) => `Купити ${lcName(n)} за ${price}: ${lc(l)}${end(l)}`, L)
        fit(
          (l) => `${l}${end(l)}${c.volume ? ` ${c.volume}.` : ''}${rate} Відправка Новою поштою.`,
          L,
        )
        if (!named)
          fit(
            (l) => `${n}${c.volume ? `, ${c.volume}` : ''} — ${lc(l)}${end(l)} Замовляйте в ${S}.`,
            L,
          )
        break
      }
      case 'category':
      case 'brand': {
        const cnt = c.count ? `${c.count} ${pluralUk(c.count, GOODS)}` : ''
        const from = c.minPrice ? ` від ${uah(c.minPrice)} ₴` : ''
        if (L) {
          fit(
            (l) => `${l}${end(l)}${cnt ? ` У каталозі ${cnt}${from}.` : ''} Доставка по Україні.`,
            L,
          )
          if (!named) fit((l) => `${n}: ${lc(l)}${end(l)}${cnt ? ` ${cnt}${from}.` : ''}`, L)
        }
        if (cnt) {
          out.push(
            `${n} в ${S}: ${cnt}${from}. Відгуки покупців, зручна оплата й доставка по Україні.`,
          )
          out.push(
            `${n}: ${cnt}${from}. Обирайте з фільтрами, читайте відгуки, отримуйте замовлення по всій Україні.`,
          )
        }
        out.push(
          `${n} — ціни, склад і відгуки в інтернет-магазині ${S}. Швидка доставка по Україні, зручна оплата.`,
        )
        break
      }
      case 'post':
        fit((l) => l, L)
        fit((l) => `${l}${end(l)} Читайте в блозі ${S}.`, L)
        if (!named) fit((l) => `${n}: ${lc(l)}${end(l)}`, L)
        break
      case 'home':
        fit((l) => `${l}${end(l)} Доставка по Україні.`, L)
        if (!named) fit((l) => `${S}: ${lc(l)}${end(l)}`, L)
        if (c.sections?.length)
          out.push(
            `${S} — ${c.sections.map(lc).join(', ')}. Відгуки покупців, зручна оплата й швидка доставка по всій Україні.`,
          )
        break
      default:
        fit((l) => `${l}${end(l)}`, L)
        if (!named) fit((l) => `${n}: ${lc(l)}${end(l)} ${S}.`, L)
        out.push(
          `${n} — інтернет-магазин ${S}: умови, контакти й відповіді на часті питання. Доставка по всій Україні.`,
        )
    }
  }
  return out
}

const KIND_UK: Record<Kind, string> = {
  product: 'товар',
  category: 'категорія товарів',
  brand: 'бренд',
  post: 'стаття блогу',
  page: 'інформаційна сторінка',
  home: 'головна сторінка магазину',
}

/** What the AI writer knows about the page: the same facts the templates use. */
export function facts(c: Ctx): string {
  const lines = [
    `Магазин: ${site()} (Україна, доставка по Україні)`,
    `Тип сторінки: ${KIND_UK[c.kind]}`,
    `Назва: ${c.name}`,
    c.brand && `Бренд: ${c.brand}`,
    c.category && `Категорія: ${c.category}`,
    c.price && `Ціна: ${uah(c.price)} грн`,
    c.minPrice && `Ціни від: ${uah(c.minPrice)} грн`,
    c.count && `Товарів: ${c.count}`,
    c.volume && `Обʼєм / кількість: ${c.volume}`,
    c.rating && `Рейтинг: ${c.rating.avg.toFixed(1)} з 5 (${c.rating.count} відгуків)`,
    c.sections?.length && `Розділи: ${c.sections.join(', ')}`,
    c.sentences.length && `Текст сторінки: ${c.sentences.slice(0, 6).join(' ').slice(0, 1200)}`,
  ]
  return lines.filter(Boolean).join('\n')
}
