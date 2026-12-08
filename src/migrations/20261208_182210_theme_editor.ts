import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`colors_background\` text;`)
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`colors_band\` text;`)
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`colors_card\` text;`)
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`colors_text\` text;`)
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`colors_heading\` text;`)
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`colors_muted\` text;`)
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`colors_border\` text;`)
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`colors_cta\` text;`)
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`colors_sale\` text;`)
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`colors_ink\` text;`)
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`fonts_heading\` text;`)
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`fonts_body\` text;`)
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`fonts_accent\` text;`)
  await db.run(sql`ALTER TABLE \`site_theme\` ADD \`grain\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`colors_background\`;`)
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`colors_band\`;`)
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`colors_card\`;`)
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`colors_text\`;`)
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`colors_heading\`;`)
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`colors_muted\`;`)
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`colors_border\`;`)
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`colors_cta\`;`)
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`colors_sale\`;`)
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`colors_ink\`;`)
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`fonts_heading\`;`)
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`fonts_body\`;`)
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`fonts_accent\`;`)
  await db.run(sql`ALTER TABLE \`site_theme\` DROP COLUMN \`grain\`;`)
}
