// lib/settleHtml: a streamed page becomes the document React's own calls would make — checked on real React
// output (renderToReadableStream), so a React update that changes the format fails here — and an unknown format is
// left alone.
import { createElement as h, Suspense, use } from 'react'
import { renderToReadableStream } from 'react-dom/server.edge'
import { describe, expect, it } from 'vitest'

import { settleHtml } from '@/lib/settleHtml'

const later = (text: string, ms: number) =>
  new Promise<string>((resolve) => setTimeout(() => resolve(text), ms))
const Part = ({ text }: { text: Promise<string> }) => h('p', null, use(text))

async function streamed() {
  const slow = later('каталог', 30)
  const inner = later('товар', 60)
  const stream = await renderToReadableStream(
    h(
      'main',
      null,
      h(Suspense, { fallback: h('i', null, 'меню…') }, h(Part, { text: later('меню', 10) })),
      h(
        Suspense,
        { fallback: h('div', null, h(Suspense, { fallback: 'x' }, h('b', null, 'заглушка'))) },
        h(Part, { text: slow }),
        h(Suspense, { fallback: h('i', null, 'ще…') }, h(Part, { text: inner })),
      ),
      h('footer', null, 'підвал'),
    ),
  )
  return new Response(stream).text()
}

const main = (html: string) => /<main>.*<\/main>/s.exec(html)?.[0]

describe('settleHtml', () => {
  it('puts every streamed part, nested ones too, in place of its skeleton', async () => {
    const html = await streamed()
    expect(html).toContain('<div hidden id="S:')
    const out = settleHtml(html)
    expect(out).not.toMatch(/<template id="B:|<div hidden id="S:|\$RC\("/)
    expect(main(out)).toBe(
      '<main><!--$--><p>меню</p><!--/$--><!--$--><p>каталог</p><!--$--><p>товар</p><!--/$--><!--/$--><footer>підвал</footer></main>',
    )
  })

  it('leaves a page without streamed parts, and one it does not understand, as it came', async () => {
    const plain = '<main><!--$--><p>є</p><!--/$--></main>'
    expect(settleHtml(plain)).toBe(plain)
    const html = await streamed()
    for (const odd of [
      html.replace('$RC("B:1"', '$RQ("B:1"'),
      html.replace('<template id="B:0">', '<template id="B:0" x>'),
      html + '<script>$RX("B:9")</script>',
    ])
      expect(settleHtml(odd)).toBe(odd)
  })
})
