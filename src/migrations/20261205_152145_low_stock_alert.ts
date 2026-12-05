// Migration: «Товар закінчується» switch in «Оформлення й доставка → Сповіщення» (a Telegram alert at ≤ 5 pieces).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`notify_low_stock\` integer;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`notify_low_stock\`;`)
}
