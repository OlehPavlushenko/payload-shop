// Prototype: smooth a flat photo background. Fit a quadratic gradient per channel to the border-like pixels,
// replace pixels close to it (soft mask), dither, save RGB PNG. node retouch.mjs in out
import { createRequire } from 'node:module'
const sharp = createRequire('D:/MyNewWork/payload-shop/package.json')('sharp')
const [inp, out] = process.argv.slice(2)
const { data, info } = await sharp(inp).removeAlpha().raw().toBuffer({ resolveWithObject: true })
const W = info.width, H = info.height, N = W * H
// light denoise to measure, not to output
const soft = (await sharp(inp).removeAlpha().blur(3).raw().toBuffer())
const px = (b, i) => [b[i * 3], b[i * 3 + 1], b[i * 3 + 2]]
// border median
const border = []
for (let x = 0; x < W; x += 4) { border.push(px(soft, x), px(soft, (H - 1) * W + x)) }
for (let y = 0; y < H; y += 4) { border.push(px(soft, y * W), px(soft, y * W + W - 1)) }
const med = [0, 1, 2].map((c) => border.map((p) => p[c]).sort((a, b) => a - b)[border.length >> 1])
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
// fit quadratic a+bx+cy+dx2+ey2+fxy on samples near the median colour (iterate twice)
function fit(pred) {
  const A = Array.from({ length: 6 }, () => new Float64Array(6)), B = [0, 1, 2].map(() => new Float64Array(6))
  let n = 0
  for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) {
    const i = y * W + x, p = px(soft, i)
    if (!pred(p, x, y)) continue
    const u = x / W - 0.5, v = y / H - 0.5, f = [1, u, v, u * u, v * v, u * v]
    for (let r = 0; r < 6; r++) { for (let c = 0; c < 6; c++) A[r][c] += f[r] * f[c]; for (let k = 0; k < 3; k++) B[k][r] += f[r] * p[k] }
    n++
  }
  const solve = (M, b) => { const m = M.map((r, i) => [...r, b[i]]); for (let i = 0; i < 6; i++) { let p = i; for (let r = i + 1; r < 6; r++) if (Math.abs(m[r][i]) > Math.abs(m[p][i])) p = r; [m[i], m[p]] = [m[p], m[i]]; for (let r = 0; r < 6; r++) if (r !== i) { const f = m[r][i] / m[i][i]; for (let c = i; c < 7; c++) m[r][c] -= f * m[i][c] } } return m.map((r, i) => r[6] / r[i]) }
  return { co: B.map((b) => solve(A, b)), n }
}
const at = (co, x, y) => { const u = x / W - 0.5, v = y / H - 0.5, f = [1, u, v, u * u, v * v, u * v]; return co.map((c) => c.reduce((s, k, j) => s + k * f[j], 0)) }
let g = fit((p) => dist(p, med) < 28)
g = fit((p, x, y) => dist(p, at(g.co, x, y)) < 12)
// background field = quadratic + a smooth correction (vignette, light falloff): normalized box blur of the
// residual over pixels that look like background
function boxBlur(a, r) {
  const t = new Float32Array(N), o = new Float32Array(N)
  for (let y = 0; y < H; y++) { let s = 0; const row = y * W; for (let x = -r; x <= r; x++) s += a[row + Math.min(W - 1, Math.max(0, x))]; for (let x = 0; x < W; x++) { t[row + x] = s / (2 * r + 1); s += a[row + Math.min(W - 1, x + r + 1)] - a[row + Math.max(0, x - r)] } }
  for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[Math.min(H - 1, Math.max(0, y)) * W + x]; for (let y = 0; y < H; y++) { o[y * W + x] = s / (2 * r + 1); s += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x] } }
  return o
}
const blur3 = (a, r) => boxBlur(boxBlur(boxBlur(a, r), r), r)
const quad = new Float32Array(N * 3)
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const b = at(g.co, x, y); quad.set(b, (y * W + x) * 3) }
const w = new Float32Array(N)
for (let i = 0; i < N; i++) w[i] = dist(px(soft, i), [quad[i * 3], quad[i * 3 + 1], quad[i * 3 + 2]]) < 22 ? 1 : 0
const R = Math.round(Math.max(W, H) / 40)
const wb = blur3(w, R)
const bg = new Float32Array(N * 3)
for (let c = 0; c < 3; c++) {
  const r = new Float32Array(N)
  for (let i = 0; i < N; i++) r[i] = w[i] ? soft[i * 3 + c] - quad[i * 3 + c] : 0
  const rb = blur3(r, R)
  for (let i = 0; i < N; i++) bg[i * 3 + c] = quad[i * 3 + c] + (wb[i] > 0.02 ? rb[i] / wb[i] : 0)
}
// region = background + its shadows: same chromaticity as the background field, any brightness from 35 % to 125 %,
// connected to the photo's border (flood fill), so a green product inside stays as it is
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b
const hsv = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx / 255] }
const [mh, ms] = hsv(...med)
const ok = new Uint8Array(N)
for (let i = 0; i < N; i++) {
  const [h, sat, v] = hsv(soft[i * 3], soft[i * 3 + 1], soft[i * 3 + 2])
  const dh = Math.min(Math.abs(h - mh), 360 - Math.abs(h - mh))
  ok[i] = (dh < 24 || sat < 0.06) && sat < ms * 2.2 + 0.05 && v > 0.08 ? 1 : 0
}
const region = new Uint8Array(N), stack = []
const push = (i) => { if (ok[i] && !region[i]) { region[i] = 1; stack.push(i) } }
for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x) }
for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1) }
while (stack.length) { const i = stack.pop(), x = i % W; if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (i >= W) push(i - W); if (i < N - W) push(i + W) }
let bgCount = 0
for (let i = 0; i < N; i++) bgCount += region[i]
// inner = region eroded 2 px (pure backdrop), band = up to 3 px around its edge (mixed pixels)
const dilate = (m, r) => { const b = blur3(Float32Array.from(m), r); return b.map((v) => (v > 0.001 ? 1 : 0)) }
const erode = (m, r) => { const b = blur3(Float32Array.from(m), r); return b.map((v) => (v > 0.999 ? 1 : 0)) }
// close small gaps between the backdrop and the product edge (the darkest shadow core, dithered specks)
{ const closed = erode(dilate(region, 3), 3); for (let i = 0; i < N; i++) region[i] = region[i] || closed[i] }
const inner = erode(region, 1), outer = dilate(region, 1)
const ib = blur3(inner, 1)
const shade = new Float32Array(N)
// shading reference: the backdrop brightness over a much larger area, so a shadow under the product stays a shadow
const L = new Float32Array(N), Lw = new Float32Array(N)
for (let i = 0; i < N; i++) { Lw[i] = region[i]; L[i] = region[i] ? lum(soft[i * 3], soft[i * 3 + 1], soft[i * 3 + 2]) : 0 }
const R2 = Math.round(Math.max(W, H) / 9), Lb = blur3(L, R2), Lwb = blur3(Lw, R2)
for (let i = 0; i < N; i++) shade[i] = lum(soft[i * 3], soft[i * 3 + 1], soft[i * 3 + 2]) / Math.max(1, Lwb[i] > 0.02 ? Lb[i] / Lwb[i] : lum(bg[i * 3], bg[i * 3 + 1], bg[i * 3 + 2]))
const RS = Math.round(Math.max(W, H) / 90)
const shw = blur3(Float32Array.from(region), RS), shv = blur3(shade.map((v, i) => (region[i] ? v : 0)), RS)
const sh = shv.map((v, i) => (shw[i] > 0.05 ? v / shw[i] : 1))
// shadows only near the product (far corners: no vignette blotches)
const prodM = new Float32Array(N)
for (let i = 0; i < N; i++) prodM[i] = region[i] ? 0 : 1
const near = blur3(prodM, Math.round(Math.max(W, H) / 14))
const C = [246, 244, 238], E = [229, 225, 214]
const o = Buffer.alloc(N * 3)
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x
  const dx = (x / W - 0.5) / 0.75, dy = (y / H - 0.45) / 0.75, t = Math.min(1, Math.hypot(dx, dy))
  const p = Math.min(1, near[i] * 3); let k = sh[i]; k = k > 0.98 ? 1 : Math.max(0.45, 1 - (0.98 - k) * 2.2 * p)
  for (let c = 0; c < 3; c++) {
    const T = C[c] + (E[c] - C[c]) * t * t
    const orig = data[i * 3 + c]
    // edge pixels: swap the green backdrop inside them for the new one (keeps the product colour, no green fringe)
    const swapped = outer[i] ? Math.min(255, orig * (T / Math.max(1, bg[i * 3 + c]))) : orig
    const flat = T * k + (Math.random() - 0.5) * 1.2
    const m = ib[i]
    o[i * 3 + c] = Math.max(0, Math.min(255, Math.round(swapped * (1 - m) + flat * m)))
  }
}
await sharp(o, { raw: { width: W, height: H, channels: 3 } }).png({ compressionLevel: 9 }).toFile(out)
console.log(JSON.stringify({ W, H, med, bgShare: +(bgCount / N).toFixed(2) }))
