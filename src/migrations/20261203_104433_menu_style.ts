// Each menu item's dropdown look (Header navItems.menuStyle: auto / wide / compact / logos / list). Also carries the
// variant display settings added at the same time by the swatches work (CheckoutSettings.variantDisplay: swatch
// mode, the card button for products with variants, per-type overrides).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`checkout_settings_variant_display_by_type\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`variant_type\` text,
  	\`swatch\` text DEFAULT 'photo',
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`checkout_settings\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`checkout_settings_variant_display_by_type_order_idx\` ON \`checkout_settings_variant_display_by_type\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`checkout_settings_variant_display_by_type_parent_id_idx\` ON \`checkout_settings_variant_display_by_type\` (\`_parent_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`header_nav_items\` ADD \`menu_style\` text DEFAULT 'auto';`)
  await db.run(
    sql`ALTER TABLE \`checkout_settings\` ADD \`variant_display_swatch\` text DEFAULT 'colour';`,
  )
  await db.run(
    sql`ALTER TABLE \`checkout_settings\` ADD \`variant_display_card_button\` text DEFAULT 'quick';`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`checkout_settings_variant_display_by_type\`;`)
  await db.run(sql`ALTER TABLE \`header_nav_items\` DROP COLUMN \`menu_style\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`variant_display_swatch\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`variant_display_card_button\`;`)
}
