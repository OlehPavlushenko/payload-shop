// «До / після» block tables (pages, page versions, categories, products, product versions). Also carries the Promo
// global's social-proof columns (social_proof_enabled / min_week / min_city), added at the same time by the parallel
// social-proof work — they belong to the schema snapshot of this migration.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`products_blocks_before_after\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`heading\` text,
  	\`before_id\` integer,
  	\`after_id\` integer,
  	\`before_label\` text DEFAULT 'До',
  	\`after_label\` text DEFAULT 'Після',
  	\`start\` numeric DEFAULT 50,
  	\`caption\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`before_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`after_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`products_blocks_before_after_order_idx\` ON \`products_blocks_before_after\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`products_blocks_before_after_parent_id_idx\` ON \`products_blocks_before_after\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`products_blocks_before_after_path_idx\` ON \`products_blocks_before_after\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`products_blocks_before_after_before_idx\` ON \`products_blocks_before_after\` (\`before_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`products_blocks_before_after_after_idx\` ON \`products_blocks_before_after\` (\`after_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`_products_v_blocks_before_after\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`heading\` text,
  	\`before_id\` integer,
  	\`after_id\` integer,
  	\`before_label\` text DEFAULT 'До',
  	\`after_label\` text DEFAULT 'Після',
  	\`start\` numeric DEFAULT 50,
  	\`caption\` text,
  	\`_uuid\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`before_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`after_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_products_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_products_v_blocks_before_after_order_idx\` ON \`_products_v_blocks_before_after\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_products_v_blocks_before_after_parent_id_idx\` ON \`_products_v_blocks_before_after\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_products_v_blocks_before_after_path_idx\` ON \`_products_v_blocks_before_after\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_products_v_blocks_before_after_before_idx\` ON \`_products_v_blocks_before_after\` (\`before_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_products_v_blocks_before_after_after_idx\` ON \`_products_v_blocks_before_after\` (\`after_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`categories_blocks_before_after\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`heading\` text,
  	\`before_id\` integer NOT NULL,
  	\`after_id\` integer NOT NULL,
  	\`before_label\` text DEFAULT 'До',
  	\`after_label\` text DEFAULT 'Після',
  	\`start\` numeric DEFAULT 50,
  	\`caption\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`before_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`after_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_before_after_order_idx\` ON \`categories_blocks_before_after\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_before_after_parent_id_idx\` ON \`categories_blocks_before_after\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_before_after_path_idx\` ON \`categories_blocks_before_after\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_before_after_before_idx\` ON \`categories_blocks_before_after\` (\`before_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_before_after_after_idx\` ON \`categories_blocks_before_after\` (\`after_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`pages_blocks_before_after\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`heading\` text,
  	\`before_id\` integer,
  	\`after_id\` integer,
  	\`before_label\` text DEFAULT 'До',
  	\`after_label\` text DEFAULT 'Після',
  	\`start\` numeric DEFAULT 50,
  	\`caption\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`before_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`after_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`pages_blocks_before_after_order_idx\` ON \`pages_blocks_before_after\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_before_after_parent_id_idx\` ON \`pages_blocks_before_after\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_before_after_path_idx\` ON \`pages_blocks_before_after\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_before_after_before_idx\` ON \`pages_blocks_before_after\` (\`before_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_before_after_after_idx\` ON \`pages_blocks_before_after\` (\`after_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`_pages_v_blocks_before_after\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`heading\` text,
  	\`before_id\` integer,
  	\`after_id\` integer,
  	\`before_label\` text DEFAULT 'До',
  	\`after_label\` text DEFAULT 'Після',
  	\`start\` numeric DEFAULT 50,
  	\`caption\` text,
  	\`_uuid\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`before_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`after_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_pages_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_before_after_order_idx\` ON \`_pages_v_blocks_before_after\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_before_after_parent_id_idx\` ON \`_pages_v_blocks_before_after\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_before_after_path_idx\` ON \`_pages_v_blocks_before_after\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_before_after_before_idx\` ON \`_pages_v_blocks_before_after\` (\`before_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_before_after_after_idx\` ON \`_pages_v_blocks_before_after\` (\`after_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`promo\` ADD \`social_proof_enabled\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`promo\` ADD \`social_proof_min_week\` numeric DEFAULT 3;`)
  await db.run(sql`ALTER TABLE \`promo\` ADD \`social_proof_min_city\` numeric DEFAULT 2;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`products_blocks_before_after\`;`)
  await db.run(sql`DROP TABLE \`_products_v_blocks_before_after\`;`)
  await db.run(sql`DROP TABLE \`categories_blocks_before_after\`;`)
  await db.run(sql`DROP TABLE \`pages_blocks_before_after\`;`)
  await db.run(sql`DROP TABLE \`_pages_v_blocks_before_after\`;`)
  await db.run(sql`ALTER TABLE \`promo\` DROP COLUMN \`social_proof_enabled\`;`)
  await db.run(sql`ALTER TABLE \`promo\` DROP COLUMN \`social_proof_min_week\`;`)
  await db.run(sql`ALTER TABLE \`promo\` DROP COLUMN \`social_proof_min_city\`;`)
}
