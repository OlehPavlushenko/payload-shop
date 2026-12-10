// Migration: «Доступ до магазину» gets «Режим демо» (hide_from_search): the site stays open, search engines get noindex.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`store_access\` ADD \`hide_from_search\` integer;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`store_access\` DROP COLUMN \`hide_from_search\`;`)
}
