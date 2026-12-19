// Whether this storefront page runs inside the admin's theme editor / page builder frame (opened with
// ?theme-preview=1, remembered for the tab by components/ThemePreview). There the owner looks at the shop: the
// chat, promo popup, spin wheel and ad tags don't load (utilities/useIdle, components/AdPixels) and nothing is
// counted (lib/analytics). Client only: false on the server.
const KEY = 'bh-theme-preview'

export function inBuilderFrame(): boolean {
  if (typeof window === 'undefined' || window.self === window.top) return false
  try {
    return (
      new URLSearchParams(location.search).has('theme-preview') || !!sessionStorage.getItem(KEY)
    )
  } catch {
    return false
  }
}
