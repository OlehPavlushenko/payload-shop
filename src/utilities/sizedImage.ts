// A media URL resized by Next's image optimizer, for plain <img> tags that show an upload smaller than its original
// (thumbnails, cards, story circles, article pictures): /_next/image?url=…&w=…&q=90 — WebP / AVIF at the width
// asked instead of a 300–900 KB PNG. Only our own uploads (/api/media/file/…, /api/review-photos/file/…, next.config
// localPatterns) are rewritten; anything else (blob: previews, static logos, empty) is returned as is. `w` must be
// one of Next's image widths (64, 96, 128, 256, 384, 640, 750, 828…). No dependencies.
const OWN = ['/api/media/file/', '/api/review-photos/file/']

export function sizedImage<T extends string | null | undefined>(src: T, w: 64 | 96 | 128 | 256 | 384 | 640 | 750 | 828): T {
  if (!src || !OWN.some((p) => src.startsWith(p))) return src
  return `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=90` as T
}
