// Migration: «Підпункти з дерева категорій» switch on the header menu's items (empty = on).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`header_nav_items\` ADD \`auto_children\` integer;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`header_nav_items\` DROP COLUMN \`auto_children\`;`)
}
