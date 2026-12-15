// Migration: the partnership landing blocks for category layouts — «Впізнаєте себе?», savings calculator, formats,
// welcome + qualifications, mentor and team stories, «Кому підійде» (15 new tables, nothing existing changes).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`categories_blocks_self_check_items\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories_blocks_self_check\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_self_check_items_order_idx\` ON \`categories_blocks_self_check_items\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_self_check_items_parent_id_idx\` ON \`categories_blocks_self_check_items\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_self_check\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`background\` text DEFAULT 'none',
  	\`eyebrow\` text,
  	\`heading\` text,
  	\`text\` text,
  	\`idle\` text,
  	\`result\` text,
  	\`button_label\` text,
  	\`button_url\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_self_check_order_idx\` ON \`categories_blocks_self_check\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_self_check_parent_id_idx\` ON \`categories_blocks_self_check\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_self_check_path_idx\` ON \`categories_blocks_self_check\` (\`_path\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_savings_calc_items\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`product_id\` integer NOT NULL,
  	\`qty\` numeric,
  	FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories_blocks_savings_calc\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_savings_calc_items_order_idx\` ON \`categories_blocks_savings_calc_items\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_savings_calc_items_parent_id_idx\` ON \`categories_blocks_savings_calc_items\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_savings_calc_items_product_idx\` ON \`categories_blocks_savings_calc_items\` (\`product_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_savings_calc\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`background\` text DEFAULT 'none',
  	\`eyebrow\` text,
  	\`heading\` text,
  	\`text\` text,
  	\`discount\` numeric NOT NULL,
  	\`starter_id\` integer,
  	\`button_label\` text,
  	\`button_url\` text,
  	\`note\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`starter_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_savings_calc_order_idx\` ON \`categories_blocks_savings_calc\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_savings_calc_parent_id_idx\` ON \`categories_blocks_savings_calc\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_savings_calc_path_idx\` ON \`categories_blocks_savings_calc\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_savings_calc_starter_idx\` ON \`categories_blocks_savings_calc\` (\`starter_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_formats_cards\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`icon\` text,
  	\`title\` text NOT NULL,
  	\`badge\` text,
  	\`text\` text,
  	\`needs\` text,
  	\`gets\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories_blocks_formats\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_formats_cards_order_idx\` ON \`categories_blocks_formats_cards\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_formats_cards_parent_id_idx\` ON \`categories_blocks_formats_cards\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_formats\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`background\` text DEFAULT 'none',
  	\`eyebrow\` text,
  	\`heading\` text,
  	\`text\` text,
  	\`button_label\` text,
  	\`button_url\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_formats_order_idx\` ON \`categories_blocks_formats\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_formats_parent_id_idx\` ON \`categories_blocks_formats\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_formats_path_idx\` ON \`categories_blocks_formats\` (\`_path\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_ladder_ranks\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`points\` text,
  	\`months\` text,
  	\`gift\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories_blocks_ladder\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_ladder_ranks_order_idx\` ON \`categories_blocks_ladder_ranks\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_ladder_ranks_parent_id_idx\` ON \`categories_blocks_ladder_ranks\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_ladder\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`background\` text DEFAULT 'none',
  	\`eyebrow\` text,
  	\`heading\` text,
  	\`text\` text,
  	\`welcome_title\` text,
  	\`welcome_condition\` text,
  	\`welcome_gift\` text,
  	\`welcome_text\` text,
  	\`welcome_image_id\` integer,
  	\`period\` text,
  	\`note\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`welcome_image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_ladder_order_idx\` ON \`categories_blocks_ladder\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_ladder_parent_id_idx\` ON \`categories_blocks_ladder\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_ladder_path_idx\` ON \`categories_blocks_ladder\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_ladder_welcome_welcome_image_idx\` ON \`categories_blocks_ladder\` (\`welcome_image_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_mentor_facts\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`value\` text NOT NULL,
  	\`label\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories_blocks_mentor\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_mentor_facts_order_idx\` ON \`categories_blocks_mentor_facts\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_mentor_facts_parent_id_idx\` ON \`categories_blocks_mentor_facts\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_mentor_stories\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`city\` text,
  	\`since\` text,
  	\`text\` text NOT NULL,
  	\`tag\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories_blocks_mentor\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_mentor_stories_order_idx\` ON \`categories_blocks_mentor_stories\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_mentor_stories_parent_id_idx\` ON \`categories_blocks_mentor_stories\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_mentor\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`background\` text DEFAULT 'none',
  	\`eyebrow\` text,
  	\`heading\` text,
  	\`photo_id\` integer,
  	\`name\` text NOT NULL,
  	\`role\` text,
  	\`responds\` text,
  	\`quote\` text,
  	\`telegram\` text,
  	\`viber\` text,
  	\`phone\` text,
  	\`note\` text,
  	\`stories_title\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`photo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_mentor_order_idx\` ON \`categories_blocks_mentor\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_mentor_parent_id_idx\` ON \`categories_blocks_mentor\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_mentor_path_idx\` ON \`categories_blocks_mentor\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_mentor_photo_idx\` ON \`categories_blocks_mentor\` (\`photo_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_fit_check_yes\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories_blocks_fit_check\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_fit_check_yes_order_idx\` ON \`categories_blocks_fit_check_yes\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_fit_check_yes_parent_id_idx\` ON \`categories_blocks_fit_check_yes\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_fit_check_no\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories_blocks_fit_check\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_fit_check_no_order_idx\` ON \`categories_blocks_fit_check_no\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_fit_check_no_parent_id_idx\` ON \`categories_blocks_fit_check_no\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_fit_check_promises\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories_blocks_fit_check\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_fit_check_promises_order_idx\` ON \`categories_blocks_fit_check_promises\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_fit_check_promises_parent_id_idx\` ON \`categories_blocks_fit_check_promises\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_fit_check\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`background\` text DEFAULT 'none',
  	\`eyebrow\` text,
  	\`heading\` text,
  	\`text\` text,
  	\`yes_title\` text,
  	\`no_title\` text,
  	\`promise_title\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_fit_check_order_idx\` ON \`categories_blocks_fit_check\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_fit_check_parent_id_idx\` ON \`categories_blocks_fit_check\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_fit_check_path_idx\` ON \`categories_blocks_fit_check\` (\`_path\`);`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`categories_blocks_self_check_items\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_self_check\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_savings_calc_items\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_savings_calc\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_formats_cards\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_formats\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_ladder_ranks\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_ladder\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_mentor_facts\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_mentor_stories\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_mentor\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_fit_check_yes\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_fit_check_no\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_fit_check_promises\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_fit_check\`;`)
}
