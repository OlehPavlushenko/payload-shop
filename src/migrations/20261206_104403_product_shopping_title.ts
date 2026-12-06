// Migration: «Назва для Google Shopping» on products (meta_shopping_title, also in the versions table) — the title the
// Google Merchant and Meta feeds use; one nullable text column each, nothing else changes.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`products\` ADD \`meta_shopping_title\` text;`)
  await db.run(sql`ALTER TABLE \`_products_v\` ADD \`version_meta_shopping_title\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`products\` DROP COLUMN \`meta_shopping_title\`;`)
  await db.run(sql`ALTER TABLE \`_products_v\` DROP COLUMN \`version_meta_shopping_title\`;`)
}
