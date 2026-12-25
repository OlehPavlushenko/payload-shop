// BioHarmony (the demo shop): which features are on and the default theme preset (src/themes/presets) (src/features/catalog, docs/ARCHITECTURE.md). Every feature is
// listed — a new one must be decided here. Changing this needs a rebuild and restart; the database stays the same.
import type { ClientConfig } from '../../src/features/catalog'

import { words } from './words'

const config: ClientConfig = {
  name: 'BioHarmony',
  features: {
    quiz: true,
    quizAi: true,
    chat: true,
    feeds: true,
    merchant: true,
    ads: true,
    migration: true,
    popups: true,
    bundles: true,
    reviews: true,
    recovery: true,
    subscriptions: true,
    abTests: true,
  },
  theme: 'bioharmony',
  words,
}

export default config
