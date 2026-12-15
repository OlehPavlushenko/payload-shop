import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`checkout_settings_review_ask_channels\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`value\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`checkout_settings\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`checkout_settings_review_ask_channels_order_idx\` ON \`checkout_settings_review_ask_channels\` (\`order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`checkout_settings_review_ask_channels_parent_idx\` ON \`checkout_settings_review_ask_channels\` (\`parent_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`orders\` ADD \`review_ask_received_at\` text;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`review_ask_sent_at\` text;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`review_ask_via\` text;`)
  await db.run(sql`ALTER TABLE \`reviews\` ADD \`order_number\` numeric;`)
  await db.run(sql`ALTER TABLE \`reviews\` ADD \`reward_code\` text;`)
  await db.run(sql`ALTER TABLE \`reviews\` ADD \`reward_sent_at\` text;`)
  await db.run(sql`ALTER TABLE \`reviews\` ADD \`reward_via\` text;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`review_ask_enabled\` integer;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`review_ask_after_days\` numeric;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`review_ask_photo_discount_code\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`checkout_settings_review_ask_channels\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`review_ask_received_at\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`review_ask_sent_at\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`review_ask_via\`;`)
  await db.run(sql`ALTER TABLE \`reviews\` DROP COLUMN \`order_number\`;`)
  await db.run(sql`ALTER TABLE \`reviews\` DROP COLUMN \`reward_code\`;`)
  await db.run(sql`ALTER TABLE \`reviews\` DROP COLUMN \`reward_sent_at\`;`)
  await db.run(sql`ALTER TABLE \`reviews\` DROP COLUMN \`reward_via\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`review_ask_enabled\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`review_ask_after_days\`;`)
  await db.run(
    sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`review_ask_photo_discount_code\`;`,
  )
}
