// Migration: the managers e-mail list keeps the addresses waiting for their confirmation letter (checkout_settings.notify_email_pending, json).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`notify_email_pending\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`notify_email_pending\`;`)
}
