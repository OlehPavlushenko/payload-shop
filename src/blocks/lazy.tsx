// The client parts of the page blocks, each as its own lazily loaded chunk (next/dynamic, still rendered on the
// server: the HTML is the same, the browser loads a block's code only on pages that show that block). Turbopack puts
// every client component a server file imports into the page's scripts, and RenderBlocks imports every block, so
// without this a product page shipped the stories, videos, sliders, forms (Lexical, react-hook-form), the QR code…
// A server-side dynamic() does not split client code (tried on RenderBlocks); it has to happen here, in a client file.
// Server block components import the client parts from here (types still from the original files). Uses next/dynamic.
'use client'

import dynamic from 'next/dynamic'

export const BeforeAfterSlider = dynamic(() =>
  import('./BeforeAfter/Slider').then((m) => m.BeforeAfterSlider),
)
export const CarouselClient = dynamic(() =>
  import('./Carousel/Component.client').then((m) => m.CarouselClient),
)
export const CategoryIndexClient = dynamic(() =>
  import('./CategoryIndex/CategoryIndexClient').then((m) => m.CategoryIndexClient),
)
export const ContactForm = dynamic(() => import('./Contact/ContactForm').then((m) => m.ContactForm))
export const FormBlock = dynamic(() => import('./Form/Component').then((m) => m.FormBlock))
export const ForYouRow = dynamic(() => import('./ForYou/ForYouRow').then((m) => m.ForYouRow))
export const HeroSliderClient = dynamic(() =>
  import('./HeroSlider/Component.client').then((m) => m.HeroSliderClient),
)
export const SavingsCalcClient = dynamic(() =>
  import('./SavingsCalc/SavingsCalcClient').then((m) => m.SavingsCalcClient),
)
export const SelfCheckClient = dynamic(() =>
  import('./SelfCheck/SelfCheckClient').then((m) => m.SelfCheckClient),
)
export const ShareCard = dynamic(() => import('./Invite/ShareCard').then((m) => m.ShareCard))
export const ShortVideosClient = dynamic(() =>
  import('./ShortVideos/Component.client').then((m) => m.ShortVideosClient),
)
export const StoriesClient = dynamic(() =>
  import('./Stories/StoriesClient').then((m) => m.StoriesClient),
)
export const TimelineSteps = dynamic(() => import('./Timeline/Steps').then((m) => m.TimelineSteps))
export const Code = dynamic(() => import('./Code/Component.client').then((m) => m.Code))
