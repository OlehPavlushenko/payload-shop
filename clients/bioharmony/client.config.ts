// BioHarmony (the demo shop): which features are on (src/features/catalog, docs/ARCHITECTURE.md). Every feature is
// listed — a new one must be decided here. Changing this needs a rebuild and restart; the database stays the same.
import type { ClientConfig } from '../../src/features/catalog'

const config: ClientConfig = {
  name: 'BioHarmony',
  features: {
    quiz: true,
    chat: true,
    feeds: true,
    popups: true,
  },
}

export default config
