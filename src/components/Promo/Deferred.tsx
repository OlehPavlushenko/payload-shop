// The promo popup and the spin wheel, loaded after the page is ready (browser idle, at most 3 s): both only show
// after their own triggers (a delay, exit intent, scroll — usePopupTrigger) or as the gift button drawn after mount,
// so their code (~100 KB with the wheel) stays out of the first load and the time to first tap. Their logic is
// unchanged: ./PromoPopup and ./SpinWheel with the props ./index.tsx reads on the server.
'use client'

import dynamic from 'next/dynamic'
import React, { type ComponentProps } from 'react'

import { useIdle } from '@/utilities/useIdle'

const PromoPopup = dynamic(() => import('./PromoPopup').then((m) => m.PromoPopup), { ssr: false })
const SpinWheel = dynamic(() => import('./SpinWheel').then((m) => m.SpinWheel), { ssr: false })

export function DeferredPromoPopup(props: ComponentProps<typeof PromoPopup>) {
  return useIdle() ? <PromoPopup {...props} /> : null
}

export function DeferredSpinWheel(props: ComponentProps<typeof SpinWheel>) {
  return useIdle() ? <SpinWheel {...props} /> : null
}
