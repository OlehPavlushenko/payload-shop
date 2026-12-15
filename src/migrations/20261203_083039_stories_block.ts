// «Сторіс» block tables on pages (blocks/Stories). Also carries the checkout_settings columns that the parallel
// «light features» work added at the same time (delivery date cut-off, installments, «Новинка» days).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`pages_blocks_stories_items\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`title\` text,
  	\`seconds\` numeric DEFAULT 6,
  	\`media_id\` integer,
  	\`cover_id\` integer,
  	\`caption\` text,
  	FOREIGN KEY (\`media_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`cover_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`pages_blocks_stories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`pages_blocks_stories_items_order_idx\` ON \`pages_blocks_stories_items\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_stories_items_parent_id_idx\` ON \`pages_blocks_stories_items\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_stories_items_media_idx\` ON \`pages_blocks_stories_items\` (\`media_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_stories_items_cover_idx\` ON \`pages_blocks_stories_items\` (\`cover_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`pages_blocks_stories\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`heading\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`pages_blocks_stories_order_idx\` ON \`pages_blocks_stories\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_stories_parent_id_idx\` ON \`pages_blocks_stories\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_stories_path_idx\` ON \`pages_blocks_stories\` (\`_path\`);`,
  )
  await db.run(sql`CREATE TABLE \`_pages_v_blocks_stories_items\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`title\` text,
  	\`seconds\` numeric DEFAULT 6,
  	\`media_id\` integer,
  	\`cover_id\` integer,
  	\`caption\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`media_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`cover_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_pages_v_blocks_stories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_stories_items_order_idx\` ON \`_pages_v_blocks_stories_items\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_stories_items_parent_id_idx\` ON \`_pages_v_blocks_stories_items\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_stories_items_media_idx\` ON \`_pages_v_blocks_stories_items\` (\`media_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_stories_items_cover_idx\` ON \`_pages_v_blocks_stories_items\` (\`cover_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`_pages_v_blocks_stories\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`heading\` text,
  	\`_uuid\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_pages_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_stories_order_idx\` ON \`_pages_v_blocks_stories\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_stories_parent_id_idx\` ON \`_pages_v_blocks_stories\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_stories_path_idx\` ON \`_pages_v_blocks_stories\` (\`_path\`);`,
  )
  await db.run(sql`CREATE TABLE \`checkout_settings_delivery_work_days\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`value\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`checkout_settings\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`checkout_settings_delivery_work_days_order_idx\` ON \`checkout_settings_delivery_work_days\` (\`order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`checkout_settings_delivery_work_days_parent_idx\` ON \`checkout_settings_delivery_work_days\` (\`parent_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`delivery_cutoff\` text DEFAULT '16:00';`)
  await db.run(
    sql`ALTER TABLE \`checkout_settings\` ADD \`delivery_transit_days\` numeric DEFAULT 1;`,
  )
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`delivery_holidays\` text;`)
  await db.run(
    sql`ALTER TABLE \`checkout_settings\` ADD \`installments_enabled\` integer DEFAULT true;`,
  )
  await db.run(
    sql`ALTER TABLE \`checkout_settings\` ADD \`installments_max_months\` numeric DEFAULT 10;`,
  )
  await db.run(
    sql`ALTER TABLE \`checkout_settings\` ADD \`installments_min_sum\` numeric DEFAULT 500;`,
  )
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`new_days\` numeric DEFAULT 30;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`pages_blocks_stories_items\`;`)
  await db.run(sql`DROP TABLE \`pages_blocks_stories\`;`)
  await db.run(sql`DROP TABLE \`_pages_v_blocks_stories_items\`;`)
  await db.run(sql`DROP TABLE \`_pages_v_blocks_stories\`;`)
  await db.run(sql`DROP TABLE \`checkout_settings_delivery_work_days\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`delivery_cutoff\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`delivery_transit_days\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`delivery_holidays\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`installments_enabled\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`installments_max_months\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`installments_min_sum\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`new_days\`;`)
}
