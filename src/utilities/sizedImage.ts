// A media URL resized by Next's image optimizer, for plain <img> tags that show an upload small (menu pictures,
// the phone search's category circles): /_next/image?url=…&w=…&q=90. Only our own uploads (/api/media/file/…,
// next.config localPatterns) are rewritten; anything else is returned as is. `w` must be one of Next's image
// widths (64, 96, 128, 256, 384, 640, 750, 828…). No dependencies.
export function sizedImage(src: string, w: 64 | 96 | 128 | 256 | 384 | 640 | 750 | 828): string {
  if (!src.startsWith('/api/media/file/')) return src
  return `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=90`
}
