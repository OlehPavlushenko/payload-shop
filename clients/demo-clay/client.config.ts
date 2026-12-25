// «Демо: Теракота» — the second demo shop on the same code (docs/ARCHITECTURE.md step 5): the «Теракота» theme
// preset, its own product card and announcement bar (./theme), the quiz, the site chat and the promo popup off.
// Build or run it with CLIENT=demo-clay (scripts/theme-link.mjs links ./theme into the storefront).
import type { ClientConfig } from '../../src/features/catalog'

import { words } from '../bioharmony/words'

const config: ClientConfig = {
  name: 'Демо: Теракота',
  features: {
    quiz: false,
    quizAi: false,
    chat: false,
    feeds: true,
    merchant: true,
    ads: true,
    migration: true,
    popups: false,
    bundles: true,
    reviews: true,
    recovery: true,
    subscriptions: true,
    abTests: true,
  },
  theme: 'clay',
  words,
}

export default config
