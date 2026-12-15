import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`categories_blocks_offer_hero_points\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories_blocks_offer_hero\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_offer_hero_points_order_idx\` ON \`categories_blocks_offer_hero_points\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_offer_hero_points_parent_id_idx\` ON \`categories_blocks_offer_hero_points\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_offer_hero\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`image_id\` integer,
  	\`eyebrow\` text,
  	\`heading\` text NOT NULL,
  	\`text\` text,
  	\`badge_value\` text,
  	\`badge_label\` text,
  	\`primary_label\` text,
  	\`primary_url\` text,
  	\`secondary_label\` text,
  	\`secondary_url\` text,
  	\`note\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_offer_hero_order_idx\` ON \`categories_blocks_offer_hero\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_offer_hero_parent_id_idx\` ON \`categories_blocks_offer_hero\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_offer_hero_path_idx\` ON \`categories_blocks_offer_hero\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_offer_hero_image_idx\` ON \`categories_blocks_offer_hero\` (\`image_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_comparison_rows\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`label\` text NOT NULL,
  	\`left\` text,
  	\`right\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories_blocks_comparison\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_comparison_rows_order_idx\` ON \`categories_blocks_comparison_rows\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_comparison_rows_parent_id_idx\` ON \`categories_blocks_comparison_rows\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_comparison\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`background\` text DEFAULT 'none',
  	\`eyebrow\` text,
  	\`heading\` text,
  	\`text\` text,
  	\`left_title\` text NOT NULL,
  	\`left_note\` text,
  	\`right_title\` text NOT NULL,
  	\`right_note\` text,
  	\`right_badge\` text,
  	\`button_label\` text,
  	\`button_url\` text,
  	\`note\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_comparison_order_idx\` ON \`categories_blocks_comparison\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_comparison_parent_id_idx\` ON \`categories_blocks_comparison\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_comparison_path_idx\` ON \`categories_blocks_comparison\` (\`_path\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_image_features_features\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`icon\` text DEFAULT 'check',
  	\`title\` text NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories_blocks_image_features\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_image_features_features_order_idx\` ON \`categories_blocks_image_features_features\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_image_features_features_parent_id_idx\` ON \`categories_blocks_image_features_features\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_image_features\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`eyebrow\` text,
  	\`heading\` text,
  	\`text\` text,
  	\`image_id\` integer,
  	\`image_position\` text DEFAULT 'right',
  	\`button_label\` text,
  	\`button_url\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_image_features_order_idx\` ON \`categories_blocks_image_features\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_image_features_parent_id_idx\` ON \`categories_blocks_image_features\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_image_features_path_idx\` ON \`categories_blocks_image_features\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_image_features_image_idx\` ON \`categories_blocks_image_features\` (\`image_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_invite_perks\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`icon\` text,
  	\`title\` text NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories_blocks_invite\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_invite_perks_order_idx\` ON \`categories_blocks_invite_perks\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_invite_perks_parent_id_idx\` ON \`categories_blocks_invite_perks\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_invite\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`background\` text DEFAULT 'none',
  	\`eyebrow\` text,
  	\`heading\` text,
  	\`text\` text,
  	\`link\` text,
  	\`share_text\` text,
  	\`note\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_invite_order_idx\` ON \`categories_blocks_invite\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_invite_parent_id_idx\` ON \`categories_blocks_invite\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_invite_path_idx\` ON \`categories_blocks_invite\` (\`_path\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_lead_form_points\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories_blocks_lead_form\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_lead_form_points_order_idx\` ON \`categories_blocks_lead_form_points\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_lead_form_points_parent_id_idx\` ON \`categories_blocks_lead_form_points\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_lead_form\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`background\` text DEFAULT 'none',
  	\`eyebrow\` text,
  	\`heading\` text,
  	\`text\` text,
  	\`form_id\` integer NOT NULL,
  	\`form_title\` text,
  	\`note\` text,
  	\`show_contacts\` integer DEFAULT true,
  	\`block_name\` text,
  	FOREIGN KEY (\`form_id\`) REFERENCES \`forms\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_lead_form_order_idx\` ON \`categories_blocks_lead_form\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_lead_form_parent_id_idx\` ON \`categories_blocks_lead_form\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_lead_form_path_idx\` ON \`categories_blocks_lead_form\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_lead_form_form_idx\` ON \`categories_blocks_lead_form\` (\`form_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`categories_blocks_catalog_grid\` ADD \`heading\` text;`)
  await db.run(sql`ALTER TABLE \`categories_blocks_catalog_grid\` ADD \`text\` text;`)
  await db.run(
    sql`ALTER TABLE \`categories_blocks_catalog_grid\` ADD \`filters\` integer DEFAULT true;`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`categories_blocks_offer_hero_points\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_offer_hero\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_comparison_rows\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_comparison\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_image_features_features\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_image_features\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_invite_perks\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_invite\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_lead_form_points\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_lead_form\`;`)
  await db.run(sql`ALTER TABLE \`categories_blocks_catalog_grid\` DROP COLUMN \`heading\`;`)
  await db.run(sql`ALTER TABLE \`categories_blocks_catalog_grid\` DROP COLUMN \`text\`;`)
  await db.run(sql`ALTER TABLE \`categories_blocks_catalog_grid\` DROP COLUMN \`filters\`;`)
}
