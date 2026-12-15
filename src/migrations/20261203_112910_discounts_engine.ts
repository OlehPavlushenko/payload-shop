// The discounts engine (docs/DISCOUNTS.md): the Discounts collection's trigger, scope (products / categories with
// exclusions, not on sale items), benefit kinds (fixed per item, fixed price, buy X get Y, every N-th, gift), conditions
// (min quantity, eligibility, per-customer limit), combinesWith and priority with the discounts_rels table; and the
// order's totals.applied / totals.discountTotal (each line's split lives in the lines JSON).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`discounts_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`products_id\` integer,
  	\`categories_id\` integer,
  	\`variants_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`discounts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`products_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`categories_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`variants_id\`) REFERENCES \`variants\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`discounts_rels_order_idx\` ON \`discounts_rels\` (\`order\`);`)
  await db.run(
    sql`CREATE INDEX \`discounts_rels_parent_idx\` ON \`discounts_rels\` (\`parent_id\`);`,
  )
  await db.run(sql`CREATE INDEX \`discounts_rels_path_idx\` ON \`discounts_rels\` (\`path\`);`)
  await db.run(
    sql`CREATE INDEX \`discounts_rels_products_id_idx\` ON \`discounts_rels\` (\`products_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`discounts_rels_categories_id_idx\` ON \`discounts_rels\` (\`categories_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`discounts_rels_variants_id_idx\` ON \`discounts_rels\` (\`variants_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`orders\` ADD \`totals_applied\` text;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`totals_discount_total\` numeric;`)
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`trigger\` text DEFAULT 'code';`)
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`applies_to\` text DEFAULT 'order';`)
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`skip_sale_items\` integer DEFAULT false;`)
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`buy_qty\` numeric DEFAULT 2;`)
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`get_qty\` numeric DEFAULT 1;`)
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`get_percent\` numeric DEFAULT 100;`)
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`max_uses\` numeric DEFAULT 0;`)
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`nth\` numeric DEFAULT 2;`)
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`fixed_price\` numeric;`)
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`min_quantity\` numeric;`)
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`eligibility\` text DEFAULT 'all';`)
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`per_customer_limit\` numeric;`)
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`combines_with_product\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`combines_with_order\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`combines_with_shipping\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`priority\` numeric DEFAULT 0;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`discounts_rels\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`totals_applied\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`totals_discount_total\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`trigger\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`applies_to\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`skip_sale_items\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`buy_qty\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`get_qty\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`get_percent\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`max_uses\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`nth\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`fixed_price\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`min_quantity\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`eligibility\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`per_customer_limit\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`combines_with_product\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`combines_with_order\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`combines_with_shipping\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`priority\`;`)
}
