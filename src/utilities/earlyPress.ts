// A press on the header's ☰ / search / cart button before React has taken it over (the page is there at once from the
// cache, its code a moment later — seconds on a slow phone) used to be lost. EARLY_PRESS_SCRIPT, inlined in <head>
// (app/(app)/layout.tsx), remembers the last press on an element with data-early="<name>"; utilities/useEarlyPress in
// the button's component replays it once it can answer. Plain module (no 'use client') so the layout can inline it.

type EarlyPress = { name: string; at: number }
declare global {
  interface Window {
    __early?: { press: EarlyPress | null; ready: Record<string, boolean> }
  }
}

export const EARLY_PRESS_SCRIPT = `(function(){var e=window.__early={press:null,ready:{}};document.addEventListener('click',function(v){var b=v.target&&v.target.closest&&v.target.closest('[data-early]');var n=b&&b.getAttribute('data-early');e.press=n&&!e.ready[n]?{name:n,at:Date.now()}:null},true)})()`

/** An older press is forgotten: a panel opening by itself long after would only surprise. */
const KEEP_MS = 10_000

/** Marks the button as answering and says whether it was pressed before. */
export function takeEarlyPress(name: string): boolean {
  const early = window.__early
  if (!early) return false
  early.ready[name] = true
  const pressed = early.press?.name === name && Date.now() - early.press.at < KEEP_MS
  if (pressed) early.press = null
  return pressed
}
