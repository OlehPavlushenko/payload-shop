// The scheduled jobs (payload.config jobs.tasks, queue «nightly», run by the in-process runner): old-data clean-up,
// supplier prices, Google Merchant, subscriptions, «Курс закінчується», review asks, unanswered chats, blog
// drafts, Nova Poshta statuses. Each handler imports its lib on demand.
import type { TaskConfig } from 'payload'

import { RUN_HOUR } from '@/lib/blog/plan'

export const jobTasks: TaskConfig[] = [
  {
    slug: 'pruneOldData',
    label: 'Очищення старих даних',
    retries: 1,
    schedule: [{ cron: '30 3 * * *', queue: 'nightly' }],
    handler: async ({ req }) => {
      const { pruneOldData } = await import('@/lib/retention.server')
      const removed = await pruneOldData(req.payload)
      req.payload.logger.info(`[retention] ${JSON.stringify(removed)}`)
      return { output: {} }
    },
  },
  {
    // Suppliers with «Оновлювати щодня»: prices and stock from their lists; managers get the summary in Telegram
    slug: 'supplierSync',
    label: 'Оновлення цін і залишків від постачальників',
    retries: 0,
    schedule: [{ cron: '0 5 * * *', queue: 'nightly' }],
    handler: async ({ req }) => {
      const { syncAllSuppliers } = await import('@/lib/suppliers/nightly.server')
      await syncAllSuppliers(req.payload)
      return { output: {} }
    },
  },
  {
    // Google Merchant Center (app «merchant»): the whole catalogue again + Google's statuses (lib/merchant)
    slug: 'merchantSync',
    label: 'Звірка товарів з Google Merchant Center',
    retries: 0,
    schedule: [{ cron: '30 5 * * *', queue: 'nightly' }],
    handler: async ({ req }) => {
      const { merchantNightly } = await import('@/lib/merchant/sync.server')
      await merchantNightly(req.payload)
      return { output: {} }
    },
  },
  {
    // «Підписка» (app subscriptions): reminders before each delivery, the end of pauses, no answer → a call or a skip
    slug: 'subscriptionsDaily',
    label: 'Підписки: нагадування й доставки',
    retries: 0,
    schedule: [{ cron: '0 10 * * *', queue: 'nightly' }],
    handler: async ({ req }) => {
      const { subscriptionsDaily } = await import('@/lib/subscriptionRemind.server')
      const done = await subscriptionsDaily(req.payload)
      req.payload.logger.info(`[subscriptions] ${JSON.stringify(done)}`)
      return { output: {} }
    },
  },
  {
    // «Курс закінчується» (CheckoutSettings.reorder): reminders to buy consumables again
    slug: 'reorderDaily',
    label: 'Нагадування про повторну покупку',
    retries: 0,
    schedule: [{ cron: '0 11 * * *', queue: 'nightly' }],
    handler: async ({ req }) => {
      const { reorderDaily } = await import('@/lib/reorder.server')
      const done = await reorderDaily(req.payload)
      req.payload.logger.info(`[reorder] ${JSON.stringify(done)}`)
      return { output: {} }
    },
  },
  {
    // «Відгук після отримання» (CheckoutSettings.reviewAsk): ask received orders' buyers for a review
    slug: 'reviewAskDaily',
    label: 'Прохання про відгук',
    retries: 0,
    schedule: [{ cron: '0 12 * * *', queue: 'nightly' }],
    handler: async ({ req }) => {
      const { reviewAskDaily } = await import('@/lib/reviewAsk.server')
      const done = await reviewAskDaily(req.payload)
      req.payload.logger.info(`[review ask] ${JSON.stringify(done)}`)
      return { output: {} }
    },
  },
  {
    // «Чат без відповіді»: a buyer waits 15+ minutes in working hours → the managers hear of it in Telegram, then
    // hourly while nobody answers (lib/chatRemind.server)
    slug: 'chatReminders',
    label: 'Нагадування про чати без відповіді',
    retries: 0,
    schedule: [{ cron: '*/15 * * * *', queue: 'nightly' }],
    handler: async ({ req }) => {
      const { remindUnansweredChats } = await import('@/lib/chatRemind.server')
      const done = await remindUnansweredChats(req.payload)
      if (done.reminded) req.payload.logger.info(`[chat reminders] ${JSON.stringify(done)}`)
      return { output: {} }
    },
  },
  {
    // «План блогу»: the next draft when its day comes (lib/blog/plan.server); a person publishes
    slug: 'blogPlanDaily',
    label: 'План блогу: нова чернетка',
    retries: 0,
    schedule: [{ cron: `0 ${RUN_HOUR} * * 1-5`, queue: 'nightly' }],
    handler: async ({ req }) => {
      const { blogPlanDaily } = await import('@/lib/blog/plan.server')
      req.payload.logger.info(`[blog plan] ${await blogPlanDaily(req)}`)
      return { output: {} }
    },
  },
  {
    // «Отримане» from Nova Poshta tracking; refusals / returns → a Telegram alert (lib/checkout/npAutoStatus.server)
    slug: 'npTrackingHourly',
    label: 'Статуси Нової Пошти',
    retries: 0,
    schedule: [{ cron: '5 * * * *', queue: 'nightly' }],
    handler: async ({ req }) => {
      const { npTrackingRun } = await import('@/lib/checkout/npAutoStatus.server')
      const done = await npTrackingRun(req.payload)
      if (done.received || done.refused)
        req.payload.logger.info(`[np tracking] ${JSON.stringify(done)}`)
      return { output: {} }
    },
  },
]
