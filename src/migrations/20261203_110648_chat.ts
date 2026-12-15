// The site chat (collections/ChatThreads with its messages, the Footer global's contact button → chat settings and
// working days) and its column in payload_locked_documents_rels. Also carries the hero slider's «effect» column
// (pages blocks), added at the same time by the parallel hero slider work.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`chat_threads_messages\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`from\` text NOT NULL,
  	\`text\` text NOT NULL,
  	\`at\` text NOT NULL,
  	\`by\` text,
  	\`tg\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`chat_threads\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`chat_threads_messages_order_idx\` ON \`chat_threads_messages\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`chat_threads_messages_parent_id_idx\` ON \`chat_threads_messages\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`chat_threads\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`contact\` text NOT NULL,
  	\`status\` text DEFAULT 'open',
  	\`needs_reply\` integer,
  	\`last_message_at\` text,
  	\`unread_buyer\` numeric DEFAULT 0,
  	\`page\` text,
  	\`product_title\` text,
  	\`cart\` text,
  	\`token\` text,
  	\`key\` text,
  	\`tg_messages\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX \`chat_threads_contact_idx\` ON \`chat_threads\` (\`contact\`);`)
  await db.run(sql`CREATE INDEX \`chat_threads_status_idx\` ON \`chat_threads\` (\`status\`);`)
  await db.run(
    sql`CREATE INDEX \`chat_threads_needs_reply_idx\` ON \`chat_threads\` (\`needs_reply\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`chat_threads_last_message_at_idx\` ON \`chat_threads\` (\`last_message_at\`);`,
  )
  await db.run(sql`CREATE UNIQUE INDEX \`chat_threads_key_idx\` ON \`chat_threads\` (\`key\`);`)
  await db.run(
    sql`CREATE INDEX \`chat_threads_updated_at_idx\` ON \`chat_threads\` (\`updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`chat_threads_created_at_idx\` ON \`chat_threads\` (\`created_at\`);`,
  )
  await db.run(sql`CREATE TABLE \`footer_contact_button_chat_days\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`value\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`footer\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`footer_contact_button_chat_days_order_idx\` ON \`footer_contact_button_chat_days\` (\`order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`footer_contact_button_chat_days_parent_idx\` ON \`footer_contact_button_chat_days\` (\`parent_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`pages_blocks_hero_slider\` ADD \`effect\` text DEFAULT 'fade';`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_hero_slider\` ADD \`effect\` text DEFAULT 'fade';`)
  await db.run(
    sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`chat_threads_id\` integer REFERENCES chat_threads(id);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_chat_threads_id_idx\` ON \`payload_locked_documents_rels\` (\`chat_threads_id\`);`,
  )
  await db.run(
    sql`ALTER TABLE \`footer\` ADD \`contact_button_chat_enabled\` integer DEFAULT true;`,
  )
  await db.run(
    sql`ALTER TABLE \`footer\` ADD \`contact_button_chat_reply_time\` text DEFAULT '15 хвилин';`,
  )
  await db.run(
    sql`ALTER TABLE \`footer\` ADD \`contact_button_chat_greeting\` text DEFAULT 'Вітаємо! Напишіть питання — підкажемо з вибором, доставкою чи оплатою.';`,
  )
  await db.run(
    sql`ALTER TABLE \`footer\` ADD \`contact_button_chat_hours_from\` numeric DEFAULT 9;`,
  )
  await db.run(sql`ALTER TABLE \`footer\` ADD \`contact_button_chat_hours_to\` numeric DEFAULT 20;`)
  await db.run(sql`ALTER TABLE \`footer\` ADD \`contact_button_chat_ai\` integer DEFAULT false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`chat_threads_messages\`;`)
  await db.run(sql`DROP TABLE \`chat_threads\`;`)
  await db.run(sql`DROP TABLE \`footer_contact_button_chat_days\`;`)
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
  	\`gift_cards_id\` integer,
  	\`bonus_entries_id\` integer,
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
  	\`review_photos_id\` integer,
  	\`product_watches_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`orders_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`form_submissions_id\`) REFERENCES \`form_submissions\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`products_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`reviews_id\`) REFERENCES \`reviews\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`categories_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`gift_cards_id\`) REFERENCES \`gift_cards\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`bonus_entries_id\`) REFERENCES \`bonus_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade,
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
  	FOREIGN KEY (\`review_photos_id\`) REFERENCES \`review_photos\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`product_watches_id\`) REFERENCES \`product_watches\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "orders_id", "form_submissions_id", "products_id", "reviews_id", "categories_id", "gift_cards_id", "bonus_entries_id", "discounts_id", "subscribers_id", "pages_id", "posts_id", "media_id", "shared_content_id", "users_id", "redirects_id", "forms_id", "checkout_drafts_id", "product_stats_id", "carts_id", "transactions_id", "addresses_id", "variants_id", "variant_types_id", "variant_options_id", "review_photos_id", "product_watches_id") SELECT "id", "order", "parent_id", "path", "orders_id", "form_submissions_id", "products_id", "reviews_id", "categories_id", "gift_cards_id", "bonus_entries_id", "discounts_id", "subscribers_id", "pages_id", "posts_id", "media_id", "shared_content_id", "users_id", "redirects_id", "forms_id", "checkout_drafts_id", "product_stats_id", "carts_id", "transactions_id", "addresses_id", "variants_id", "variant_types_id", "variant_options_id", "review_photos_id", "product_watches_id" FROM \`payload_locked_documents_rels\`;`,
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
    sql`CREATE INDEX \`payload_locked_documents_rels_gift_cards_id_idx\` ON \`payload_locked_documents_rels\` (\`gift_cards_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_bonus_entries_id_idx\` ON \`payload_locked_documents_rels\` (\`bonus_entries_id\`);`,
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
    sql`CREATE INDEX \`payload_locked_documents_rels_review_photos_id_idx\` ON \`payload_locked_documents_rels\` (\`review_photos_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_product_watches_id_idx\` ON \`payload_locked_documents_rels\` (\`product_watches_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`pages_blocks_hero_slider\` DROP COLUMN \`effect\`;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_hero_slider\` DROP COLUMN \`effect\`;`)
  await db.run(sql`ALTER TABLE \`footer\` DROP COLUMN \`contact_button_chat_enabled\`;`)
  await db.run(sql`ALTER TABLE \`footer\` DROP COLUMN \`contact_button_chat_reply_time\`;`)
  await db.run(sql`ALTER TABLE \`footer\` DROP COLUMN \`contact_button_chat_greeting\`;`)
  await db.run(sql`ALTER TABLE \`footer\` DROP COLUMN \`contact_button_chat_hours_from\`;`)
  await db.run(sql`ALTER TABLE \`footer\` DROP COLUMN \`contact_button_chat_hours_to\`;`)
  await db.run(sql`ALTER TABLE \`footer\` DROP COLUMN \`contact_button_chat_ai\`;`)
}
