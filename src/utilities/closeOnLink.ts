// One rule for every storefront panel (cart drawer, phone menu, quick view, «Додано в кошик», search): a click on a
// link inside it closes it. Closing on a new address alone missed links to the page already open (the address stays
// the same, so the panel stayed over the page). A plain left click on a link of this site only: new-tab links,
// modifier clicks and tel: / mailto: leave the panel as it is. The close runs after the click is handled, so the
// link still navigates. Plain TypeScript (React event types).
import type React from 'react'

export function closeOnLink(close: () => void) {
  return (e: React.MouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href]')
    if (!a || a.target === '_blank' || a.origin !== window.location.origin) return
    setTimeout(close, 0)
  }
}
