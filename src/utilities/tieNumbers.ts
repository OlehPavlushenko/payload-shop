// Keeps numbers and Latin product names whole in plain texts typed in the admin: «2 500 ₴», «3 шт.», «Start Box»
// never break across lines, and a one-letter word or a short preposition never hangs at a line end («CHOICE в /
// Україні», «Номер ТТН на / пошту»)
// («Безкоштовно від 2 / 500 ₴»). Swaps the ordinary spaces inside a number and before its unit for no-break
// spaces. Plain TypeScript, browser and server.
const NBSP = ' '

export function tieNumbers(text: string): string
export function tieNumbers(text: string | null | undefined): string | null | undefined
export function tieNumbers(text: string | null | undefined) {
  if (!text) return text
  return (
    text
      .replace(/(\d) (?=\d{3}(?!\d))/g, `$1${NBSP}`)
      .replace(/(\d) (?=(₴|грн|шт|%|хв|год|дн|дні|днів|мл|г|кг|см|капс)(?![\p{L}]))/gu, `$1${NBSP}`)
      .replace(/(^|\s)(від|до|№) (?=\d)/g, `$1$2${NBSP}`)
      // «Безкоштовно від 2 500 ₴»: the word before «від / до + number» stays with it
      .replace(/(\p{L}) (?=(від|до) \d)/gu, `$1${NBSP}`)
      // «Нова Пошта» in any case form stays whole («…за тарифами Нової / Пошти»)
      .replace(/(Нов\p{L}+) (?=Пошт)/gu, `$1${NBSP}`)
      // «в», «у», «з», «і», «й», «а», «о», «на», «до», «по», «за», «не», «для», «та» stay with the next word (twice: «і в …»)
      .replace(
        /(^|[\s(«])([ВвУуЗзІіЙйАаОо]|[Нн]а|[Дд]о|[Пп]о|[Зз]а|[Нн]е|[Дд]ля|[Тт]а) /gu,
        `$1$2${NBSP}`,
      )
      .replace(
        /(^|[\s(«])([ВвУуЗзІіЙйАаОо]|[Нн]а|[Дд]о|[Пп]о|[Зз]а|[Нн]е|[Дд]ля|[Тт]а) /gu,
        `$1$2${NBSP}`,
      )
      // Latin product names in a Ukrainian text stay whole: «Start Box», «Healthy Slim», «Biotech Wave»
      .replace(/\b([A-Z][a-z]+) (?=[A-Z][a-z]+\b)/g, `$1${NBSP}`)
  )
}
