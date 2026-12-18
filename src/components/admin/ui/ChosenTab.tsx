// The lists' tabs (.orders-list__tabs: orders, products, «Незавершені») scroll sideways in one row up to 900 px: this
// brings the chosen tab ([aria-current]) to the middle once the page is shown, so the filter in use is visible.
// Renders nothing; put it next to the tabs. Client component.
'use client'

import { useEffect } from 'react'

export function ChosenTab() {
  useEffect(() => {
    const tabs = document.querySelector<HTMLElement>('.orders-list__tabs')
    const on = tabs?.querySelector<HTMLElement>('[aria-current]')
    if (tabs && on && tabs.scrollWidth > tabs.clientWidth)
      tabs.scrollLeft = on.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2
  }, [])
  return null
}
