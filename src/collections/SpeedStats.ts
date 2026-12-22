// SpeedStats: how fast the shop is for its real visitors, counted per day, kind of page and device (no personal
// data). Each row is one metric (lib/speed METRICS) as a histogram: b0…b12 = how many page openings fell between the
// metric's edges, n = all of them; from it «Аналітика → Швидкість сайту» takes the value 75% of visitors get or better.
// version = the shop's release and commit that day (a change marks an update on the chart). Written by POST /next/track
// (lib/speed.server, an atomic SQL upsert). key = «<day>:<page>:<device>:<metric>», day = YYYY-MM-DD in Kyiv.
import type { CollectionConfig } from 'payload'

import { allow } from '@/access/roles'
import { BUCKETS } from '@/lib/speed'

export const SpeedStats: CollectionConfig = {
  slug: 'speed-stats',
  labels: { singular: 'Швидкість за день', plural: 'Швидкість сайту (по днях)' },
  access: {
    create: allow('owner'),
    read: allow('analytics'),
    update: allow('owner'),
    delete: allow('owner'),
  },
  admin: { useAsTitle: 'key', defaultColumns: ['day', 'page', 'device', 'metric', 'n'] },
  fields: [
    { name: 'key', type: 'text', required: true, unique: true, index: true },
    { name: 'day', type: 'text', required: true, index: true },
    { name: 'page', type: 'text', required: true },
    { name: 'device', type: 'text', required: true },
    { name: 'metric', type: 'text', required: true },
    { name: 'version', type: 'text' },
    { name: 'n', type: 'number', defaultValue: 0 },
    ...Array.from({ length: BUCKETS }, (_, i) => ({
      name: `b${i}`,
      type: 'number' as const,
      defaultValue: 0,
    })),
  ],
  timestamps: false,
}
