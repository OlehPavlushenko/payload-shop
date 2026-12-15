// Review photos (ReviewPhotos collection, Reviews.photos array) and the Promo global's «Соціальний доказ» tab.
// The schema push also held the parallel «money» work at that moment — gift certificates (GiftCards, orders.gift,
// orders.totals giftCard*), bonuses (BonusEntries, orders.totals bonus*) and their CheckoutSettings fields — so
// they are created here too; the next migration diffs against this snapshot and won't repeat them.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`reviews_photos\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`photo_id\` integer NOT NULL,
  	FOREIGN KEY (\`photo_id\`) REFERENCES \`review_photos\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`reviews\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`reviews_photos_order_idx\` ON \`reviews_photos\` (\`_order\`);`)
  await db.run(
    sql`CREATE INDEX \`reviews_photos_parent_id_idx\` ON \`reviews_photos\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE INDEX \`reviews_photos_photo_idx\` ON \`reviews_photos\` (\`photo_id\`);`)
  await db.run(sql`CREATE TABLE \`review_photos\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`alt\` text,
  	\`public\` integer DEFAULT false,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`url\` text,
  	\`thumbnail_u_r_l\` text,
  	\`filename\` text,
  	\`mime_type\` text,
  	\`filesize\` numeric,
  	\`width\` numeric,
  	\`height\` numeric,
  	\`focal_x\` numeric,
  	\`focal_y\` numeric
  );
  `)
  await db.run(sql`CREATE INDEX \`review_photos_public_idx\` ON \`review_photos\` (\`public\`);`)
  await db.run(
    sql`CREATE INDEX \`review_photos_updated_at_idx\` ON \`review_photos\` (\`updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`review_photos_created_at_idx\` ON \`review_photos\` (\`created_at\`);`,
  )
  await db.run(
    sql`CREATE UNIQUE INDEX \`review_photos_filename_idx\` ON \`review_photos\` (\`filename\`);`,
  )
  await db.run(sql`CREATE TABLE \`gift_cards_uses\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`order_number\` numeric,
  	\`amount\` numeric,
  	\`at\` text,
  	\`returned\` integer,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`gift_cards\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`gift_cards_uses_order_idx\` ON \`gift_cards_uses\` (\`_order\`);`)
  await db.run(
    sql`CREATE INDEX \`gift_cards_uses_parent_id_idx\` ON \`gift_cards_uses\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`gift_cards\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`code\` text NOT NULL,
  	\`status\` text DEFAULT 'active',
  	\`expires_at\` text,
  	\`initial\` numeric NOT NULL,
  	\`balance\` numeric NOT NULL,
  	\`recipient_name\` text,
  	\`recipient_email\` text,
  	\`message\` text,
  	\`buyer_order\` numeric,
  	\`sent_at\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`gift_cards_code_idx\` ON \`gift_cards\` (\`code\`);`)
  await db.run(sql`CREATE INDEX \`gift_cards_updated_at_idx\` ON \`gift_cards\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`gift_cards_created_at_idx\` ON \`gift_cards\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`bonus_entries\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`customer_id\` integer NOT NULL,
  	\`order_number\` numeric,
  	\`kind\` text DEFAULT 'manual' NOT NULL,
  	\`amount\` numeric NOT NULL,
  	\`status\` text DEFAULT 'active',
  	\`note\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`customer_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(
    sql`CREATE INDEX \`bonus_entries_customer_idx\` ON \`bonus_entries\` (\`customer_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`bonus_entries_order_number_idx\` ON \`bonus_entries\` (\`order_number\`);`,
  )
  await db.run(sql`CREATE INDEX \`bonus_entries_status_idx\` ON \`bonus_entries\` (\`status\`);`)
  await db.run(
    sql`CREATE INDEX \`bonus_entries_updated_at_idx\` ON \`bonus_entries\` (\`updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`bonus_entries_created_at_idx\` ON \`bonus_entries\` (\`created_at\`);`,
  )
  await db.run(sql`ALTER TABLE \`orders\` ADD \`totals_bonus_spent\` numeric;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`totals_bonus_earned\` numeric;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`totals_gift_card_code\` text;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`totals_gift_card\` numeric;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`gift_recipient_name\` text;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`gift_recipient_email\` text;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`gift_codes\` text;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`gift_message\` text;`)
  await db.run(
    sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`review_photos_id\` integer REFERENCES review_photos(id);`,
  )
  await db.run(
    sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`gift_cards_id\` integer REFERENCES gift_cards(id);`,
  )
  await db.run(
    sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`bonus_entries_id\` integer REFERENCES bonus_entries(id);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_review_photos_id_idx\` ON \`payload_locked_documents_rels\` (\`review_photos_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_gift_cards_id_idx\` ON \`payload_locked_documents_rels\` (\`gift_cards_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_bonus_entries_id_idx\` ON \`payload_locked_documents_rels\` (\`bonus_entries_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`bonuses_enabled\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`bonuses_percent\` numeric DEFAULT 3;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`bonuses_max_share\` numeric DEFAULT 30;`)
  await db.run(
    sql`ALTER TABLE \`checkout_settings\` ADD \`gift_cards_enabled\` integer DEFAULT true;`,
  )
  await db.run(
    sql`ALTER TABLE \`checkout_settings\` ADD \`gift_cards_amounts\` text DEFAULT '500, 1000, 2000';`,
  )
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`gift_cards_min\` numeric DEFAULT 200;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`gift_cards_max\` numeric DEFAULT 10000;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`gift_cards_months\` numeric DEFAULT 12;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`reviews_photos\`;`)
  await db.run(sql`DROP TABLE \`review_photos\`;`)
  await db.run(sql`DROP TABLE \`gift_cards_uses\`;`)
  await db.run(sql`DROP TABLE \`gift_cards\`;`)
  await db.run(sql`DROP TABLE \`bonus_entries\`;`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_payload_locked_documents_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`orders_id\` integer,
  	\`form_submissions_id\` integer,
  	\`products_id\` integer,
  	\`reviews_id\` integer,
  	\`categories_id\` integer,
  	\`discounts_id\` integer,
  	\`subscribers_id\` integer,
  	\`pages_id\` integer,
  	\`posts_id\` integer,
  	\`media_id\` integer,
  	\`shared_content_id\` integer,
  	\`users_id\` integer,
  	\`redirects_id\` integer,
  	\`forms_id\` integer,
  	\`checkout_drafts_id\` integer,
  	\`product_stats_id\` integer,
  	\`carts_id\` integer,
  	\`transactions_id\` integer,
  	\`addresses_id\` integer,
  	\`variants_id\` integer,
  	\`variant_types_id\` integer,
  	\`variant_options_id\` integer,
  	\`product_watches_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`orders_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`form_submissions_id\`) REFERENCES \`form_submissions\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`products_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`reviews_id\`) REFERENCES \`reviews\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`categories_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`discounts_id\`) REFERENCES \`discounts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`subscribers_id\`) REFERENCES \`subscribers\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`pages_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`posts_id\`) REFERENCES \`posts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`media_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`shared_content_id\`) REFERENCES \`shared_content\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`redirects_id\`) REFERENCES \`redirects\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`forms_id\`) REFERENCES \`forms\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`checkout_drafts_id\`) REFERENCES \`checkout_drafts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`product_stats_id\`) REFERENCES \`product_stats\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`carts_id\`) REFERENCES \`carts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`transactions_id\`) REFERENCES \`transactions\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`addresses_id\`) REFERENCES \`addresses\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`variants_id\`) REFERENCES \`variants\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`variant_types_id\`) REFERENCES \`variant_types\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`variant_options_id\`) REFERENCES \`variant_options\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`product_watches_id\`) REFERENCES \`product_watches\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "orders_id", "form_submissions_id", "products_id", "reviews_id", "categories_id", "discounts_id", "subscribers_id", "pages_id", "posts_id", "media_id", "shared_content_id", "users_id", "redirects_id", "forms_id", "checkout_drafts_id", "product_stats_id", "carts_id", "transactions_id", "addresses_id", "variants_id", "variant_types_id", "variant_options_id", "product_watches_id") SELECT "id", "order", "parent_id", "path", "orders_id", "form_submissions_id", "products_id", "reviews_id", "categories_id", "discounts_id", "subscribers_id", "pages_id", "posts_id", "media_id", "shared_content_id", "users_id", "redirects_id", "forms_id", "checkout_drafts_id", "product_stats_id", "carts_id", "transactions_id", "addresses_id", "variants_id", "variant_types_id", "variant_options_id", "product_watches_id" FROM \`payload_locked_documents_rels\`;`,
  )
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`)
  await db.run(
    sql`ALTER TABLE \`__new_payload_locked_documents_rels\` RENAME TO \`payload_locked_documents_rels\`;`,
  )
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_orders_id_idx\` ON \`payload_locked_documents_rels\` (\`orders_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_form_submissions_id_idx\` ON \`payload_locked_documents_rels\` (\`form_submissions_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_products_id_idx\` ON \`payload_locked_documents_rels\` (\`products_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_reviews_id_idx\` ON \`payload_locked_documents_rels\` (\`reviews_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_categories_id_idx\` ON \`payload_locked_documents_rels\` (\`categories_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_discounts_id_idx\` ON \`payload_locked_documents_rels\` (\`discounts_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_subscribers_id_idx\` ON \`payload_locked_documents_rels\` (\`subscribers_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_pages_id_idx\` ON \`payload_locked_documents_rels\` (\`pages_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_posts_id_idx\` ON \`payload_locked_documents_rels\` (\`posts_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_media_id_idx\` ON \`payload_locked_documents_rels\` (\`media_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_shared_content_id_idx\` ON \`payload_locked_documents_rels\` (\`shared_content_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_redirects_id_idx\` ON \`payload_locked_documents_rels\` (\`redirects_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_forms_id_idx\` ON \`payload_locked_documents_rels\` (\`forms_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_checkout_drafts_id_idx\` ON \`payload_locked_documents_rels\` (\`checkout_drafts_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_product_stats_id_idx\` ON \`payload_locked_documents_rels\` (\`product_stats_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_carts_id_idx\` ON \`payload_locked_documents_rels\` (\`carts_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_transactions_id_idx\` ON \`payload_locked_documents_rels\` (\`transactions_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_addresses_id_idx\` ON \`payload_locked_documents_rels\` (\`addresses_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_variants_id_idx\` ON \`payload_locked_documents_rels\` (\`variants_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_variant_types_id_idx\` ON \`payload_locked_documents_rels\` (\`variant_types_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_variant_options_id_idx\` ON \`payload_locked_documents_rels\` (\`variant_options_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_product_watches_id_idx\` ON \`payload_locked_documents_rels\` (\`product_watches_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`totals_bonus_spent\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`totals_bonus_earned\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`totals_gift_card_code\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`totals_gift_card\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`gift_recipient_name\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`gift_recipient_email\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`gift_codes\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`gift_message\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`bonuses_enabled\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`bonuses_percent\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`bonuses_max_share\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`gift_cards_enabled\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`gift_cards_amounts\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`gift_cards_min\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`gift_cards_max\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`gift_cards_months\`;`)
}
