// Puts the streamed parts of a finished page where they belong. React sends a page with Suspense as a skeleton first,
// each part later in a hidden block («<div hidden id="S:1">») plus a call $RC("B:1","S:1") that moves it into place.
// In a page kept whole (lib/pageCache) that only hurts: the browser may draw the skeleton first, and React then waits
// up to ~0.3 s before it shows the part. The result here is the document those calls would have made, so hydration
// sees what it expects. Anything it doesn't recognise (another React version's format) → the page as it came.
// Plain text work, no imports. Test: tests/int/settleHtml.int.spec.ts.

const MARK = /<!--(\$[?!~]?|\/\$)-->/g
const DIV = /<(script|style|textarea)\b[^]*?<\/\1>|<(\/?)div[\s>]/g
const CALL = /\$R([CS])\("([BS]:[0-9a-f]+)","([SP]:[0-9a-f]+)"\)/g

/** The index of the «<!--/$-->» that closes the boundary whose content starts at `from`, or -1. */
function boundaryEnd(html: string, from: number) {
  let depth = 0
  MARK.lastIndex = from
  for (let m = MARK.exec(html); m; m = MARK.exec(html)) {
    if (m[1] !== '/$') depth++
    else if (depth-- === 0) return m.index
  }
  return -1
}

/** The index of the «</div>» that closes the div whose content starts at `from`, or -1. */
function divEnd(html: string, from: number) {
  let depth = 0
  DIV.lastIndex = from
  for (let m = DIV.exec(html); m; m = DIV.exec(html)) {
    if (m[1]) continue
    if (!m[2]) depth++
    else if (depth-- === 0) return m.index
  }
  return -1
}

export function settleHtml(source: string): string {
  let html = source
  for (const [call, kind, a, b] of source.matchAll(CALL)) {
    // $RC(boundary, part): the part replaces the skeleton; $RS(part, spot): it fills a spot inside another part
    const [part, hole] = kind === 'C' ? [b, a] : [a, b]
    const tag = `<div hidden id="${part}">`
    const at = html.indexOf(tag)
    const end = at < 0 ? -1 : divEnd(html, at + tag.length)
    if (end < 0) return source
    const content = html.slice(at + tag.length, end)
    html = html.slice(0, at) + html.slice(end + '</div>'.length)
    // The script that defines $RC stays, without the call
    html = html.replace(`<script>${call}</script>`, '').replace(call, '')

    const spot = `<template id="${hole}"></template>`
    const open = kind === 'C' ? '<!--$?-->' : ''
    const from = html.indexOf(open + spot)
    if (from < 0) return source
    const to = from + open.length + spot.length
    const close = kind === 'C' ? boundaryEnd(html, to) : to
    if (close < 0) return source
    html = html.slice(0, from) + (open && '<!--$-->') + content + html.slice(close)
  }
  return /<template id="[BP]:|<div hidden id="S:|\$R[CRSX]\("/.test(html) ? source : html
}
