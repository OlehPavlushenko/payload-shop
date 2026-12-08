import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`header_layout\` text;`)
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`card_style\` text;`)
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`buttons\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`header_layout\`;`)
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`card_style\`;`)
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`buttons\`;`)
}
