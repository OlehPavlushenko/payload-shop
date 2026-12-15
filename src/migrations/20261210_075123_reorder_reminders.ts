// Migration: «Курс закінчується» reminders — orders.reorder (sentAt, via, code) and CheckoutSettings.reorder
// (enabled, leadDays, discountCode, channels).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`checkout_settings_reorder_channels\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`value\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`checkout_settings\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`checkout_settings_reorder_channels_order_idx\` ON \`checkout_settings_reorder_channels\` (\`order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`checkout_settings_reorder_channels_parent_idx\` ON \`checkout_settings_reorder_channels\` (\`parent_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`orders\` ADD \`reorder_sent_at\` text;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`reorder_via\` text;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`reorder_code\` text;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`reorder_enabled\` integer;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`reorder_lead_days\` numeric;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`reorder_discount_code\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`checkout_settings_reorder_channels\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`reorder_sent_at\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`reorder_via\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`reorder_code\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`reorder_enabled\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`reorder_lead_days\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`reorder_discount_code\`;`)
}
