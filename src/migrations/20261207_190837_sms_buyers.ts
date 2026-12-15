// Migration: buyers' SMS — CheckoutSettings «SMS покупцям» (sms_*) and the «Журнал SMS» collection (sms_log).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`sms_log\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`phone\` text,
  	\`text\` text,
  	\`event\` text,
  	\`order_number\` numeric,
  	\`provider\` text,
  	\`parts\` numeric,
  	\`status\` text,
  	\`message_id\` text,
  	\`error\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX \`sms_log_phone_idx\` ON \`sms_log\` (\`phone\`);`)
  await db.run(sql`CREATE INDEX \`sms_log_order_number_idx\` ON \`sms_log\` (\`order_number\`);`)
  await db.run(sql`CREATE INDEX \`sms_log_updated_at_idx\` ON \`sms_log\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`sms_log_created_at_idx\` ON \`sms_log\` (\`created_at\`);`)
  await db.run(
    sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`sms_log_id\` integer REFERENCES sms_log(id);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_sms_log_id_idx\` ON \`payload_locked_documents_rels\` (\`sms_log_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`sms_enabled\` integer;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`sms_provider\` text;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`sms_sender\` text;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`sms_placed\` integer;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`sms_shipped\` integer;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`sms_cancelled\` integer;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`sms_only_no_telegram\` integer;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`sms_placed_text\` text;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`sms_shipped_text\` text;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`sms_cancelled_text\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`sms_log\`;`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_payload_locked_documents_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`orders_id\` integer,
  	\`products_id\` integer,
  	\`categories_id\` integer,
  	\`reviews_id\` integer,
  	\`suppliers_id\` integer,
  	\`chat_threads_id\` integer,
  	\`subscribers_id\` integer,
  	\`form_submissions_id\` integer,
  	\`bonus_entries_id\` integer,
  	\`discounts_id\` integer,
  	\`gift_cards_id\` integer,
  	\`pages_id\` integer,
  	\`posts_id\` integer,
  	\`shared_content_id\` integer,
  	\`media_id\` integer,
  	\`users_id\` integer,
  	\`redirects_id\` integer,
  	\`forms_id\` integer,
  	\`checkout_drafts_id\` integer,
  	\`product_stats_id\` integer,
  	\`product_watches_id\` integer,
  	\`review_photos_id\` integer,
  	\`carts_id\` integer,
  	\`transactions_id\` integer,
  	\`addresses_id\` integer,
  	\`variants_id\` integer,
  	\`variant_types_id\` integer,
  	\`variant_options_id\` integer,
  	\`ai_usage_id\` integer,
  	\`change_log_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`orders_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`products_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`categories_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`reviews_id\`) REFERENCES \`reviews\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`suppliers_id\`) REFERENCES \`suppliers\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`chat_threads_id\`) REFERENCES \`chat_threads\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`subscribers_id\`) REFERENCES \`subscribers\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`form_submissions_id\`) REFERENCES \`form_submissions\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`bonus_entries_id\`) REFERENCES \`bonus_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`discounts_id\`) REFERENCES \`discounts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`gift_cards_id\`) REFERENCES \`gift_cards\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`pages_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`posts_id\`) REFERENCES \`posts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`shared_content_id\`) REFERENCES \`shared_content\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`media_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`redirects_id\`) REFERENCES \`redirects\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`forms_id\`) REFERENCES \`forms\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`checkout_drafts_id\`) REFERENCES \`checkout_drafts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`product_stats_id\`) REFERENCES \`product_stats\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`product_watches_id\`) REFERENCES \`product_watches\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`review_photos_id\`) REFERENCES \`review_photos\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`carts_id\`) REFERENCES \`carts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`transactions_id\`) REFERENCES \`transactions\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`addresses_id\`) REFERENCES \`addresses\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`variants_id\`) REFERENCES \`variants\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`variant_types_id\`) REFERENCES \`variant_types\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`variant_options_id\`) REFERENCES \`variant_options\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`ai_usage_id\`) REFERENCES \`ai_usage\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`change_log_id\`) REFERENCES \`change_log\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "orders_id", "products_id", "categories_id", "reviews_id", "suppliers_id", "chat_threads_id", "subscribers_id", "form_submissions_id", "bonus_entries_id", "discounts_id", "gift_cards_id", "pages_id", "posts_id", "shared_content_id", "media_id", "users_id", "redirects_id", "forms_id", "checkout_drafts_id", "product_stats_id", "product_watches_id", "review_photos_id", "carts_id", "transactions_id", "addresses_id", "variants_id", "variant_types_id", "variant_options_id", "ai_usage_id", "change_log_id") SELECT "id", "order", "parent_id", "path", "orders_id", "products_id", "categories_id", "reviews_id", "suppliers_id", "chat_threads_id", "subscribers_id", "form_submissions_id", "bonus_entries_id", "discounts_id", "gift_cards_id", "pages_id", "posts_id", "shared_content_id", "media_id", "users_id", "redirects_id", "forms_id", "checkout_drafts_id", "product_stats_id", "product_watches_id", "review_photos_id", "carts_id", "transactions_id", "addresses_id", "variants_id", "variant_types_id", "variant_options_id", "ai_usage_id", "change_log_id" FROM \`payload_locked_documents_rels\`;`,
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
    sql`CREATE INDEX \`payload_locked_documents_rels_products_id_idx\` ON \`payload_locked_documents_rels\` (\`products_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_categories_id_idx\` ON \`payload_locked_documents_rels\` (\`categories_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_reviews_id_idx\` ON \`payload_locked_documents_rels\` (\`reviews_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_suppliers_id_idx\` ON \`payload_locked_documents_rels\` (\`suppliers_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_chat_threads_id_idx\` ON \`payload_locked_documents_rels\` (\`chat_threads_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_subscribers_id_idx\` ON \`payload_locked_documents_rels\` (\`subscribers_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_form_submissions_id_idx\` ON \`payload_locked_documents_rels\` (\`form_submissions_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_bonus_entries_id_idx\` ON \`payload_locked_documents_rels\` (\`bonus_entries_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_discounts_id_idx\` ON \`payload_locked_documents_rels\` (\`discounts_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_gift_cards_id_idx\` ON \`payload_locked_documents_rels\` (\`gift_cards_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_pages_id_idx\` ON \`payload_locked_documents_rels\` (\`pages_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_posts_id_idx\` ON \`payload_locked_documents_rels\` (\`posts_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_shared_content_id_idx\` ON \`payload_locked_documents_rels\` (\`shared_content_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_media_id_idx\` ON \`payload_locked_documents_rels\` (\`media_id\`);`,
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
    sql`CREATE INDEX \`payload_locked_documents_rels_product_watches_id_idx\` ON \`payload_locked_documents_rels\` (\`product_watches_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_review_photos_id_idx\` ON \`payload_locked_documents_rels\` (\`review_photos_id\`);`,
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
    sql`CREATE INDEX \`payload_locked_documents_rels_ai_usage_id_idx\` ON \`payload_locked_documents_rels\` (\`ai_usage_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_change_log_id_idx\` ON \`payload_locked_documents_rels\` (\`change_log_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`sms_enabled\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`sms_provider\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`sms_sender\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`sms_placed\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`sms_shipped\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`sms_cancelled\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`sms_only_no_telegram\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`sms_placed_text\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`sms_shipped_text\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`sms_cancelled_text\`;`)
}
