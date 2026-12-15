// Admin pass 2026-12-14: the search panel and the cookie banner get globals of their own (search-panel, cookie-banner) with the data copied from promo; promo keeps the old columns, its hidden search tab makes the quick links nullable (the generated table rebuild).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`search_panel_quick_links\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`label\` text NOT NULL,
  	\`url\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`search_panel\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`search_panel_quick_links_order_idx\` ON \`search_panel_quick_links\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`search_panel_quick_links_parent_id_idx\` ON \`search_panel_quick_links\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`search_panel\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`products_heading\` text DEFAULT 'Часто купують',
  	\`products_limit\` numeric DEFAULT 6,
  	\`products_category_id\` integer,
  	\`categories_heading\` text DEFAULT 'Категорії',
  	\`updated_at\` text,
  	\`created_at\` text,
  	FOREIGN KEY (\`products_category_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(
    sql`CREATE INDEX \`search_panel_products_category_idx\` ON \`search_panel\` (\`products_category_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`search_panel_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`categories_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`search_panel\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`categories_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`search_panel_rels_order_idx\` ON \`search_panel_rels\` (\`order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`search_panel_rels_parent_idx\` ON \`search_panel_rels\` (\`parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`search_panel_rels_path_idx\` ON \`search_panel_rels\` (\`path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`search_panel_rels_categories_id_idx\` ON \`search_panel_rels\` (\`categories_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`cookie_banner\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`enabled\` integer DEFAULT true,
  	\`heading\` text,
  	\`text\` text,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
  // The data moves over from the promo global (its old tabs stay, hidden)
  await db.run(sql`INSERT INTO \`search_panel\` (\`id\`, \`products_heading\`, \`products_limit\`, \`products_category_id\`, \`categories_heading\`, \`updated_at\`, \`created_at\`)
    SELECT 1, \`search_products_heading\`, \`search_products_limit\`, \`search_products_category_id\`, \`search_categories_heading\`, \`updated_at\`, \`created_at\` FROM \`promo\` ORDER BY \`id\` LIMIT 1;`)
  await db.run(sql`INSERT INTO \`search_panel_quick_links\` (\`_order\`, \`_parent_id\`, \`id\`, \`label\`, \`url\`)
    SELECT q.\`_order\`, 1, q.\`id\`, q.\`label\`, q.\`url\` FROM \`promo_search_quick_links\` q WHERE EXISTS (SELECT 1 FROM \`search_panel\` WHERE \`id\` = 1);`)
  await db.run(sql`INSERT INTO \`search_panel_rels\` (\`order\`, \`parent_id\`, \`path\`, \`categories_id\`)
    SELECT r.\`order\`, 1, 'categories', r.\`categories_id\` FROM \`promo_rels\` r WHERE r.\`path\` = 'search.categories' AND EXISTS (SELECT 1 FROM \`search_panel\` WHERE \`id\` = 1);`)
  await db.run(sql`INSERT INTO \`cookie_banner\` (\`id\`, \`enabled\`, \`heading\`, \`text\`, \`updated_at\`, \`created_at\`)
    SELECT 1, \`cookies_enabled\`, \`cookies_heading\`, \`cookies_text\`, \`updated_at\`, \`created_at\` FROM \`promo\` ORDER BY \`id\` LIMIT 1;`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_promo_search_quick_links\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`label\` text,
  	\`url\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`promo\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`INSERT INTO \`__new_promo_search_quick_links\`("_order", "_parent_id", "id", "label", "url") SELECT "_order", "_parent_id", "id", "label", "url" FROM \`promo_search_quick_links\`;`,
  )
  await db.run(sql`DROP TABLE \`promo_search_quick_links\`;`)
  await db.run(
    sql`ALTER TABLE \`__new_promo_search_quick_links\` RENAME TO \`promo_search_quick_links\`;`,
  )
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(
    sql`CREATE INDEX \`promo_search_quick_links_order_idx\` ON \`promo_search_quick_links\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`promo_search_quick_links_parent_id_idx\` ON \`promo_search_quick_links\` (\`_parent_id\`);`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`search_panel_quick_links\`;`)
  await db.run(sql`DROP TABLE \`search_panel\`;`)
  await db.run(sql`DROP TABLE \`search_panel_rels\`;`)
  await db.run(sql`DROP TABLE \`cookie_banner\`;`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_promo_search_quick_links\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`label\` text NOT NULL,
  	\`url\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`promo\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`INSERT INTO \`__new_promo_search_quick_links\`("_order", "_parent_id", "id", "label", "url") SELECT "_order", "_parent_id", "id", "label", "url" FROM \`promo_search_quick_links\`;`,
  )
  await db.run(sql`DROP TABLE \`promo_search_quick_links\`;`)
  await db.run(
    sql`ALTER TABLE \`__new_promo_search_quick_links\` RENAME TO \`promo_search_quick_links\`;`,
  )
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(
    sql`CREATE INDEX \`promo_search_quick_links_order_idx\` ON \`promo_search_quick_links\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`promo_search_quick_links_parent_id_idx\` ON \`promo_search_quick_links\` (\`_parent_id\`);`,
  )
}
