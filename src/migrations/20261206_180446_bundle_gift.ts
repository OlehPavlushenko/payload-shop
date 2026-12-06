// Migration: «Зробити подарунком» for bundle sets — the Bundles global's gift switches (packaging products live in bundles_rels) and orders.contact.giftNote (packaging + card text for the manager).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`orders\` ADD \`contact_gift_note\` text;`)
  await db.run(sql`ALTER TABLE \`bundles\` ADD \`gift_enabled\` integer;`)
  await db.run(sql`ALTER TABLE \`bundles\` ADD \`gift_card\` integer;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`contact_gift_note\`;`)
  await db.run(sql`ALTER TABLE \`bundles\` DROP COLUMN \`gift_enabled\`;`)
  await db.run(sql`ALTER TABLE \`bundles\` DROP COLUMN \`gift_card\`;`)
}
