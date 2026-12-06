// Migration: Google title and description for categories and brands (categories.meta_title / meta_description,
// filled with «Згенерувати» in the admin); two nullable columns, nothing else changes.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`categories\` ADD \`meta_title\` text;`)
  await db.run(sql`ALTER TABLE \`categories\` ADD \`meta_description\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`categories\` DROP COLUMN \`meta_title\`;`)
  await db.run(sql`ALTER TABLE \`categories\` DROP COLUMN \`meta_description\`;`)
}
