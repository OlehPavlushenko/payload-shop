import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`subscriptions_lines\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`product_id\` integer,
  	\`variant_id\` integer,
  	\`quantity\` numeric,
  	\`title\` text,
  	FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`variant_id\`) REFERENCES \`variants\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`subscriptions\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`subscriptions_lines_order_idx\` ON \`subscriptions_lines\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`subscriptions_lines_parent_id_idx\` ON \`subscriptions_lines\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`subscriptions_lines_product_idx\` ON \`subscriptions_lines\` (\`product_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`subscriptions_lines_variant_idx\` ON \`subscriptions_lines\` (\`variant_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`subscriptions_timeline\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`at\` text,
  	\`kind\` text,
  	\`note\` text,
  	\`by\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`subscriptions\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`subscriptions_timeline_order_idx\` ON \`subscriptions_timeline\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`subscriptions_timeline_parent_id_idx\` ON \`subscriptions_timeline\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`subscriptions\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`title\` text,
  	\`status\` text,
  	\`days\` numeric,
  	\`next_date\` text,
  	\`paused_until\` text,
  	\`payment\` text,
  	\`count\` numeric,
  	\`origin_order\` numeric,
  	\`last_order\` numeric,
  	\`contact_full_name\` text,
  	\`contact_phone\` text,
  	\`contact_email\` text,
  	\`customer_id\` integer,
  	\`form\` text,
  	\`cycle_reminded_at\` text,
  	\`cycle_day_reminded_at\` text,
  	\`cycle_needs_call\` integer,
  	\`consent_version\` numeric,
  	\`consent_at\` text,
  	\`consent_ip\` text,
  	\`consent_text\` text,
  	\`cancel_reason\` text,
  	\`cancel_note\` text,
  	\`cancel_at\` text,
  	\`cancel_saved\` integer,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`customer_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`subscriptions_status_idx\` ON \`subscriptions\` (\`status\`);`)
  await db.run(
    sql`CREATE INDEX \`subscriptions_next_date_idx\` ON \`subscriptions\` (\`next_date\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`subscriptions_origin_order_idx\` ON \`subscriptions\` (\`origin_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`subscriptions_contact_contact_phone_idx\` ON \`subscriptions\` (\`contact_phone\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`subscriptions_contact_contact_email_idx\` ON \`subscriptions\` (\`contact_email\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`subscriptions_customer_idx\` ON \`subscriptions\` (\`customer_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`subscriptions_cycle_cycle_needs_call_idx\` ON \`subscriptions\` (\`cycle_needs_call\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`subscriptions_updated_at_idx\` ON \`subscriptions\` (\`updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`subscriptions_created_at_idx\` ON \`subscriptions\` (\`created_at\`);`,
  )
  await db.run(sql`ALTER TABLE \`orders\` ADD \`subscription_ref\` numeric;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`subscription_seq\` numeric;`)
  await db.run(
    sql`CREATE INDEX \`orders_subscription_subscription_ref_idx\` ON \`orders\` (\`subscription_ref\`);`,
  )
  await db.run(sql`ALTER TABLE \`products\` ADD \`subscription_mode\` text;`)
  await db.run(sql`ALTER TABLE \`products\` ADD \`subscription_percent\` numeric;`)
  await db.run(sql`ALTER TABLE \`products\` ADD \`subscription_pack_days\` numeric;`)
  await db.run(sql`ALTER TABLE \`products\` ADD \`subscription_plans\` text;`)
  await db.run(sql`ALTER TABLE \`_products_v\` ADD \`version_subscription_mode\` text;`)
  await db.run(sql`ALTER TABLE \`_products_v\` ADD \`version_subscription_percent\` numeric;`)
  await db.run(sql`ALTER TABLE \`_products_v\` ADD \`version_subscription_pack_days\` numeric;`)
  await db.run(sql`ALTER TABLE \`_products_v\` ADD \`version_subscription_plans\` text;`)
  await db.run(
    sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`subscriptions_id\` integer REFERENCES subscriptions(id);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_subscriptions_id_idx\` ON \`payload_locked_documents_rels\` (\`subscriptions_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`subscriptions_percent\` numeric;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`subscriptions_intervals\` text;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`subscriptions_remind_days\` numeric;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`subscriptions_no_answer\` text;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`subscriptions_all_products\` text;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`subscriptions_cod\` text;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`subscriptions_packs\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`subscriptions_lines\`;`)
  await db.run(sql`DROP TABLE \`subscriptions_timeline\`;`)
  await db.run(sql`DROP TABLE \`subscriptions\`;`)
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
  	\`chat_knowledge_id\` integer,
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
  	\`sms_log_id\` integer,
  	\`change_log_id\` integer,
  	\`remarks_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`orders_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`products_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`categories_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`reviews_id\`) REFERENCES \`reviews\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`suppliers_id\`) REFERENCES \`suppliers\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`chat_threads_id\`) REFERENCES \`chat_threads\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`chat_knowledge_id\`) REFERENCES \`chat_knowledge\`(\`id\`) ON UPDATE no action ON DELETE cascade,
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
  	FOREIGN KEY (\`sms_log_id\`) REFERENCES \`sms_log\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`change_log_id\`) REFERENCES \`change_log\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`remarks_id\`) REFERENCES \`remarks\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "orders_id", "products_id", "categories_id", "reviews_id", "suppliers_id", "chat_threads_id", "chat_knowledge_id", "subscribers_id", "form_submissions_id", "bonus_entries_id", "discounts_id", "gift_cards_id", "pages_id", "posts_id", "shared_content_id", "media_id", "users_id", "redirects_id", "forms_id", "checkout_drafts_id", "product_stats_id", "product_watches_id", "review_photos_id", "carts_id", "transactions_id", "addresses_id", "variants_id", "variant_types_id", "variant_options_id", "ai_usage_id", "sms_log_id", "change_log_id", "remarks_id") SELECT "id", "order", "parent_id", "path", "orders_id", "products_id", "categories_id", "reviews_id", "suppliers_id", "chat_threads_id", "chat_knowledge_id", "subscribers_id", "form_submissions_id", "bonus_entries_id", "discounts_id", "gift_cards_id", "pages_id", "posts_id", "shared_content_id", "media_id", "users_id", "redirects_id", "forms_id", "checkout_drafts_id", "product_stats_id", "product_watches_id", "review_photos_id", "carts_id", "transactions_id", "addresses_id", "variants_id", "variant_types_id", "variant_options_id", "ai_usage_id", "sms_log_id", "change_log_id", "remarks_id" FROM \`payload_locked_documents_rels\`;`,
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
    sql`CREATE INDEX \`payload_locked_documents_rels_chat_knowledge_id_idx\` ON \`payload_locked_documents_rels\` (\`chat_knowledge_id\`);`,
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
    sql`CREATE INDEX \`payload_locked_documents_rels_sms_log_id_idx\` ON \`payload_locked_documents_rels\` (\`sms_log_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_change_log_id_idx\` ON \`payload_locked_documents_rels\` (\`change_log_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_remarks_id_idx\` ON \`payload_locked_documents_rels\` (\`remarks_id\`);`,
  )
  await db.run(sql`DROP INDEX \`orders_subscription_subscription_ref_idx\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`subscription_ref\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`subscription_seq\`;`)
  await db.run(sql`ALTER TABLE \`products\` DROP COLUMN \`subscription_mode\`;`)
  await db.run(sql`ALTER TABLE \`products\` DROP COLUMN \`subscription_percent\`;`)
  await db.run(sql`ALTER TABLE \`products\` DROP COLUMN \`subscription_pack_days\`;`)
  await db.run(sql`ALTER TABLE \`products\` DROP COLUMN \`subscription_plans\`;`)
  await db.run(sql`ALTER TABLE \`_products_v\` DROP COLUMN \`version_subscription_mode\`;`)
  await db.run(sql`ALTER TABLE \`_products_v\` DROP COLUMN \`version_subscription_percent\`;`)
  await db.run(sql`ALTER TABLE \`_products_v\` DROP COLUMN \`version_subscription_pack_days\`;`)
  await db.run(sql`ALTER TABLE \`_products_v\` DROP COLUMN \`version_subscription_plans\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`subscriptions_percent\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`subscriptions_intervals\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`subscriptions_remind_days\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`subscriptions_no_answer\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`subscriptions_all_products\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`subscriptions_cod\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`subscriptions_packs\`;`)
}
