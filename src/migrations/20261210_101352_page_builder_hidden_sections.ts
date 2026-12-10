import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`categories\` ADD \`hidden_sections\` text;`)
  await db.run(sql`ALTER TABLE \`pages\` ADD \`hidden_sections\` text;`)
  await db.run(sql`ALTER TABLE \`_pages_v\` ADD \`version_hidden_sections\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`categories\` DROP COLUMN \`hidden_sections\`;`)
  await db.run(sql`ALTER TABLE \`pages\` DROP COLUMN \`hidden_sections\`;`)
  await db.run(sql`ALTER TABLE \`_pages_v\` DROP COLUMN \`version_hidden_sections\`;`)
}
