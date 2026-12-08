import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`product_layout\` text;`)
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`footer_style\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`product_layout\`;`)
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`footer_style\`;`)
}
