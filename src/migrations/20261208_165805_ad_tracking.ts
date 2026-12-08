import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`ad_tracking\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`ga4_measurement_id\` text,
  	\`ga4_api_secret\` text,
  	\`google_ads_conversion_id\` text,
  	\`google_ads_purchase_label\` text,
  	\`meta_pixel_id\` text,
  	\`meta_access_token\` text,
  	\`meta_test_code\` text,
  	\`server_gtm_url\` text,
  	\`stats\` text,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`ads\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`ad_tracking\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`ads\`;`)
}
