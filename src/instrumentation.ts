// Runs once when the server starts (Next's instrumentation hook). Next reads every resized picture of its disk cache
// on the first /_next/image request after a start, and all pictures wait for it: 7 s on the live shop with 7166 copies
// (2026-12-24). So the shop asks itself right away: a request without parameters answers 400 but starts that reading.
// Uses nothing of the shop's; a failure changes nothing (the first visitor waits, as before).
export function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NODE_ENV !== 'production') return
  if (process.env.NEXT_PHASE === 'phase-production-build') return
  const port = process.env.PORT || '3000'
  // The server answers only after register() has returned
  const timer = setTimeout(() => {
    void fetch(`http://127.0.0.1:${port}/_next/image`, {
      signal: AbortSignal.timeout(10_000),
    }).catch(() => undefined)
  }, 1000)
  timer.unref()
}
