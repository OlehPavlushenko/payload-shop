// The order «Хронологія» event (built by ./timeline.server, drawn by components/admin/OrderPanel/Timeline). Shared type.
export type TimelineEvent = {
  at: string
  title: string
  lines?: string[]
  who?: string
  tone?: 'good' | 'warn' | 'bad' | 'muted'
}
