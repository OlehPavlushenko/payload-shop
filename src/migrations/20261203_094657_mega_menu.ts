// Mega menu: a promo tile per Header menu item (header_nav_items_promo, its own table) and «Широке меню з фото»
// (header.mega_photos).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`header_nav_items_promo\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`image_id\` integer NOT NULL,
  	\`eyebrow\` text DEFAULT 'Хіт тижня',
  	\`title\` text NOT NULL,
  	\`url\` text NOT NULL,
  	\`button_label\` text DEFAULT 'Дивитися',
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`header_nav_items\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`header_nav_items_promo_order_idx\` ON \`header_nav_items_promo\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`header_nav_items_promo_parent_id_idx\` ON \`header_nav_items_promo\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`header_nav_items_promo_image_idx\` ON \`header_nav_items_promo\` (\`image_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`header\` ADD \`mega_photos\` integer DEFAULT true;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`header_nav_items_promo\`;`)
  await db.run(sql`ALTER TABLE \`header\` DROP COLUMN \`mega_photos\`;`)
}
