// Screenshot for a remark: what the visitor sees right now (the window at its scroll, an open popup / drawer in
// place, the layer's own UI left out) with the marked place outlined in red. modern-screenshot (DOM → SVG → canvas)
// is imported only when a remark is sent, so nobody else downloads it. Returns a JPEG data URL of at most ~350 KB
// (collections/Remarks field `shot`), or null when the browser can't draw it — the remark is sent anyway.
// Fast on long pages (the home page: 2 200 elements, 93 pictures, 6 videos — it never finished, now about 3 s): videos
// are left out (the library waits for their frames forever), so is everything that starts below the window, pictures
// outside the window become an empty one, and a resource that doesn't load in 1.5 s is skipped.
import type { RemarkPin } from '@/lib/remarks'

const UI = 'data-remarks-ui'
const MODAL = 'data-shot-modal'
const MAX_LEN = 350_000
const SKIP = 'data-shot-skip'
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='

/** The marked place in window coordinates: an outlined area, or a point. */
function placeOf(pin: RemarkPin | null): { x: number; y: number; w?: number; h?: number } | null {
  if (!pin || pin.x == null || pin.y == null) return null
  const x = (pin.x / 100) * document.documentElement.scrollWidth - scrollX
  const y = pin.y - scrollY
  return pin.w && pin.h ? { x, y, w: pin.w, h: pin.h } : { x, y }
}

export async function captureView(pin: RemarkPin | null): Promise<string | null> {
  const modals = Array.from(document.querySelectorAll('dialog')).filter((d) => d.matches(':modal'))
  try {
    const { domToCanvas } = await import('modern-screenshot')
    const W = innerWidth
    const H = innerHeight
    const scale = Math.min(1, 1280 / W)
    // A modal <dialog> lives in the browser's top layer, which a copy of the page doesn't have: the page is drawn
    // without it, dimmed like ::backdrop, and the dialog is drawn on top from its own copy at its place on screen
    for (const d of modals) d.setAttribute(MODAL, '')
    for (const img of Array.from(document.images)) {
      const r = img.getBoundingClientRect()
      if (r.width === 0 || r.bottom < 0 || r.top > H || r.right < 0 || r.left > W)
        img.setAttribute(SKIP, '')
    }
    const below = new Set<Element>()
    for (const el of Array.from(document.body.querySelectorAll('*'))) {
      if (el.getBoundingClientRect().top > H + 40) below.add(el)
    }
    const common = {
      scale,
      timeout: 1500,
      onCloneEachNode: (clone: Node) => {
        if (clone instanceof HTMLImageElement && clone.hasAttribute(SKIP)) {
          clone.removeAttribute('srcset')
          clone.src = BLANK
        }
      },
    }
    const leaveOut = (node: Node, alsoModals: boolean) =>
      node instanceof Element &&
      (node.hasAttribute(UI) ||
        node.tagName === 'VIDEO' ||
        below.has(node) ||
        (alsoModals && node.hasAttribute(MODAL)))
    const canvas = await domToCanvas(document.documentElement, {
      ...common,
      width: W,
      height: H,
      backgroundColor: getComputedStyle(document.body).backgroundColor || '#ffffff',
      filter: (node) => !leaveOut(node, true),
      // The page moves up by the scroll; fixed parts (header bar, drawer, buttons) stay where they are on screen
      style: { marginTop: `${-scrollY}px`, marginLeft: `${-scrollX}px` },
    })
    const ctx = canvas.getContext('2d')
    if (ctx && modals.length) {
      ctx.fillStyle = 'rgb(20 30 20 / 0.55)'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      for (const d of modals) {
        const r = d.getBoundingClientRect()
        const box = await domToCanvas(d, {
          ...common,
          width: r.width,
          height: r.height,
          backgroundColor: null,
          filter: (node) => !leaveOut(node, false),
          // Its own size, no scrollbars, and still the frame for its absolutely placed parts (the close button)
          style: {
            position: 'relative',
            overflow: 'hidden',
            margin: '0',
            inset: 'auto',
            maxWidth: 'none',
            maxHeight: 'none',
          },
        })
        ctx.drawImage(box, r.left * scale, r.top * scale, r.width * scale, r.height * scale)
      }
    }
    const place = placeOf(pin)
    if (ctx && place) {
      ctx.save()
      ctx.scale(canvas.width / W, canvas.height / H)
      ctx.strokeStyle = '#e11d48'
      ctx.lineWidth = 3
      if (place.w && place.h) ctx.strokeRect(place.x, place.y, place.w, place.h)
      else {
        ctx.beginPath()
        ctx.arc(place.x, place.y, 18, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()
    }
    for (const q of [0.72, 0.55, 0.4, 0.3]) {
      const url = canvas.toDataURL('image/jpeg', q)
      if (url.length <= MAX_LEN) return url
    }
    return null
  } catch {
    return null
  } finally {
    for (const d of modals) d.removeAttribute(MODAL)
    for (const img of Array.from(document.querySelectorAll(`[${SKIP}]`))) img.removeAttribute(SKIP)
  }
}
