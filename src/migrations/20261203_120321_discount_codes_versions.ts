// Discounts admin (docs/DISCOUNTS.md §6): the discount-codes table (generated one-off codes, collections/DiscountCodes),
// the discounts' version tables («Журнал змін»: _discounts_v, _discounts_v_rels), and the discounts table rebuilt in the
// new column order (sidebar fields first; the data is copied over).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`_discounts_v\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`parent_id\` integer,
  	\`version_priority\` numeric DEFAULT 0,
  	\`version_active\` integer DEFAULT true,
  	\`version_code\` text NOT NULL,
  	\`version_title\` text,
  	\`version_trigger\` text DEFAULT 'code',
  	\`version_applies_to\` text DEFAULT 'order',
  	\`version_skip_sale_items\` integer DEFAULT false,
  	\`version_type\` text DEFAULT 'percentage',
  	\`version_percent\` numeric,
  	\`version_buy_qty\` numeric DEFAULT 2,
  	\`version_get_qty\` numeric DEFAULT 1,
  	\`version_get_percent\` numeric DEFAULT 100,
  	\`version_max_uses\` numeric DEFAULT 0,
  	\`version_nth\` numeric DEFAULT 2,
  	\`version_amount\` numeric,
  	\`version_fixed_price\` numeric,
  	\`version_min_subtotal\` numeric,
  	\`version_min_quantity\` numeric,
  	\`version_starts_at\` text,
  	\`version_ends_at\` text,
  	\`version_usage_limit\` numeric,
  	\`version_times_used\` numeric DEFAULT 0,
  	\`version_eligibility\` text DEFAULT 'all',
  	\`version_per_customer_limit\` numeric,
  	\`version_combines_with_product\` integer DEFAULT true,
  	\`version_combines_with_order\` integer DEFAULT true,
  	\`version_combines_with_shipping\` integer DEFAULT true,
  	\`version_once_per_customer\` integer DEFAULT false,
  	\`version_only_email\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`discounts\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_discounts_v_parent_idx\` ON \`_discounts_v\` (\`parent_id\`);`)
  await db.run(
    sql`CREATE INDEX \`_discounts_v_version_version_code_idx\` ON \`_discounts_v\` (\`version_code\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_discounts_v_version_version_only_email_idx\` ON \`_discounts_v\` (\`version_only_email\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_discounts_v_version_version_updated_at_idx\` ON \`_discounts_v\` (\`version_updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_discounts_v_version_version_created_at_idx\` ON \`_discounts_v\` (\`version_created_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_discounts_v_created_at_idx\` ON \`_discounts_v\` (\`created_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_discounts_v_updated_at_idx\` ON \`_discounts_v\` (\`updated_at\`);`,
  )
  await db.run(sql`CREATE TABLE \`_discounts_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`products_id\` integer,
  	\`categories_id\` integer,
  	\`variants_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_discounts_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`products_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`categories_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`variants_id\`) REFERENCES \`variants\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_discounts_v_rels_order_idx\` ON \`_discounts_v_rels\` (\`order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_discounts_v_rels_parent_idx\` ON \`_discounts_v_rels\` (\`parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_discounts_v_rels_path_idx\` ON \`_discounts_v_rels\` (\`path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_discounts_v_rels_products_id_idx\` ON \`_discounts_v_rels\` (\`products_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_discounts_v_rels_categories_id_idx\` ON \`_discounts_v_rels\` (\`categories_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_discounts_v_rels_variants_id_idx\` ON \`_discounts_v_rels\` (\`variants_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`discount_codes\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`code\` text NOT NULL,
  	\`discount_id\` integer NOT NULL,
  	\`usage_limit\` numeric DEFAULT 1,
  	\`times_used\` numeric DEFAULT 0,
  	\`last_order\` numeric,
  	\`used_at\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`discount_id\`) REFERENCES \`discounts\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(
    sql`CREATE UNIQUE INDEX \`discount_codes_code_idx\` ON \`discount_codes\` (\`code\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`discount_codes_discount_idx\` ON \`discount_codes\` (\`discount_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`discount_codes_updated_at_idx\` ON \`discount_codes\` (\`updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`discount_codes_created_at_idx\` ON \`discount_codes\` (\`created_at\`);`,
  )
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_discounts\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`priority\` numeric DEFAULT 0,
  	\`active\` integer DEFAULT true,
  	\`code\` text NOT NULL,
  	\`title\` text,
  	\`trigger\` text DEFAULT 'code',
  	\`applies_to\` text DEFAULT 'order',
  	\`skip_sale_items\` integer DEFAULT false,
  	\`type\` text DEFAULT 'percentage',
  	\`percent\` numeric,
  	\`buy_qty\` numeric DEFAULT 2,
  	\`get_qty\` numeric DEFAULT 1,
  	\`get_percent\` numeric DEFAULT 100,
  	\`max_uses\` numeric DEFAULT 0,
  	\`nth\` numeric DEFAULT 2,
  	\`amount\` numeric,
  	\`fixed_price\` numeric,
  	\`min_subtotal\` numeric,
  	\`min_quantity\` numeric,
  	\`starts_at\` text,
  	\`ends_at\` text,
  	\`usage_limit\` numeric,
  	\`times_used\` numeric DEFAULT 0,
  	\`eligibility\` text DEFAULT 'all',
  	\`per_customer_limit\` numeric,
  	\`combines_with_product\` integer DEFAULT true,
  	\`combines_with_order\` integer DEFAULT true,
  	\`combines_with_shipping\` integer DEFAULT true,
  	\`once_per_customer\` integer DEFAULT false,
  	\`only_email\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(
    sql`INSERT INTO \`__new_discounts\`("id", "priority", "active", "code", "title", "trigger", "applies_to", "skip_sale_items", "type", "percent", "buy_qty", "get_qty", "get_percent", "max_uses", "nth", "amount", "fixed_price", "min_subtotal", "min_quantity", "starts_at", "ends_at", "usage_limit", "times_used", "eligibility", "per_customer_limit", "combines_with_product", "combines_with_order", "combines_with_shipping", "once_per_customer", "only_email", "updated_at", "created_at") SELECT "id", "priority", "active", "code", "title", "trigger", "applies_to", "skip_sale_items", "type", "percent", "buy_qty", "get_qty", "get_percent", "max_uses", "nth", "amount", "fixed_price", "min_subtotal", "min_quantity", "starts_at", "ends_at", "usage_limit", "times_used", "eligibility", "per_customer_limit", "combines_with_product", "combines_with_order", "combines_with_shipping", "once_per_customer", "only_email", "updated_at", "created_at" FROM \`discounts\`;`,
  )
  await db.run(sql`DROP TABLE \`discounts\`;`)
  await db.run(sql`ALTER TABLE \`__new_discounts\` RENAME TO \`discounts\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE UNIQUE INDEX \`discounts_code_idx\` ON \`discounts\` (\`code\`);`)
  await db.run(sql`CREATE INDEX \`discounts_only_email_idx\` ON \`discounts\` (\`only_email\`);`)
  await db.run(sql`CREATE INDEX \`discounts_updated_at_idx\` ON \`discounts\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`discounts_created_at_idx\` ON \`discounts\` (\`created_at\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`_discounts_v\`;`)
  await db.run(sql`DROP TABLE \`_discounts_v_rels\`;`)
  await db.run(sql`DROP TABLE \`discount_codes\`;`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_discounts\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`code\` text NOT NULL,
  	\`title\` text,
  	\`trigger\` text DEFAULT 'code',
  	\`applies_to\` text DEFAULT 'order',
  	\`skip_sale_items\` integer DEFAULT false,
  	\`type\` text DEFAULT 'percentage' NOT NULL,
  	\`percent\` numeric,
  	\`buy_qty\` numeric DEFAULT 2,
  	\`get_qty\` numeric DEFAULT 1,
  	\`get_percent\` numeric DEFAULT 100,
  	\`max_uses\` numeric DEFAULT 0,
  	\`nth\` numeric DEFAULT 2,
  	\`amount\` numeric,
  	\`fixed_price\` numeric,
  	\`min_subtotal\` numeric,
  	\`min_quantity\` numeric,
  	\`starts_at\` text,
  	\`ends_at\` text,
  	\`usage_limit\` numeric,
  	\`times_used\` numeric DEFAULT 0,
  	\`eligibility\` text DEFAULT 'all',
  	\`per_customer_limit\` numeric,
  	\`combines_with_product\` integer DEFAULT true,
  	\`combines_with_order\` integer DEFAULT true,
  	\`combines_with_shipping\` integer DEFAULT true,
  	\`priority\` numeric DEFAULT 0,
  	\`once_per_customer\` integer DEFAULT false,
  	\`only_email\` text,
  	\`active\` integer DEFAULT true,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(
    sql`INSERT INTO \`__new_discounts\`("id", "code", "title", "trigger", "applies_to", "skip_sale_items", "type", "percent", "buy_qty", "get_qty", "get_percent", "max_uses", "nth", "amount", "fixed_price", "min_subtotal", "min_quantity", "starts_at", "ends_at", "usage_limit", "times_used", "eligibility", "per_customer_limit", "combines_with_product", "combines_with_order", "combines_with_shipping", "priority", "once_per_customer", "only_email", "active", "updated_at", "created_at") SELECT "id", "code", "title", "trigger", "applies_to", "skip_sale_items", "type", "percent", "buy_qty", "get_qty", "get_percent", "max_uses", "nth", "amount", "fixed_price", "min_subtotal", "min_quantity", "starts_at", "ends_at", "usage_limit", "times_used", "eligibility", "per_customer_limit", "combines_with_product", "combines_with_order", "combines_with_shipping", "priority", "once_per_customer", "only_email", "active", "updated_at", "created_at" FROM \`discounts\`;`,
  )
  await db.run(sql`DROP TABLE \`discounts\`;`)
  await db.run(sql`ALTER TABLE \`__new_discounts\` RENAME TO \`discounts\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE UNIQUE INDEX \`discounts_code_idx\` ON \`discounts\` (\`code\`);`)
  await db.run(sql`CREATE INDEX \`discounts_only_email_idx\` ON \`discounts\` (\`only_email\`);`)
  await db.run(sql`CREATE INDEX \`discounts_updated_at_idx\` ON \`discounts\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`discounts_created_at_idx\` ON \`discounts\` (\`created_at\`);`)
}
