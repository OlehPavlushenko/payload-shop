import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`ad_tracking\` ADD \`tiktok_pixel_id\` text;`)
  await db.run(sql`ALTER TABLE \`ad_tracking\` ADD \`tiktok_access_token\` text;`)
  await db.run(sql`ALTER TABLE \`ad_tracking\` ADD \`tiktok_test_code\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`ad_tracking\` DROP COLUMN \`tiktok_pixel_id\`;`)
  await db.run(sql`ALTER TABLE \`ad_tracking\` DROP COLUMN \`tiktok_access_token\`;`)
  await db.run(sql`ALTER TABLE \`ad_tracking\` DROP COLUMN \`tiktok_test_code\`;`)
}
