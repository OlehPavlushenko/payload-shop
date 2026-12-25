import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`pages_blocks_reviews_wall_reviews\` ADD \`product_slug\` text;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_reviews_wall_reviews\` ADD \`product_slug\` text;`)
  await db.run(
    sql`ALTER TABLE \`checkout_settings\` ADD \`variant_display_card_swatches\` text DEFAULT 'show';`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`pages_blocks_reviews_wall_reviews\` DROP COLUMN \`product_slug\`;`)
  await db.run(
    sql`ALTER TABLE \`_pages_v_blocks_reviews_wall_reviews\` DROP COLUMN \`product_slug\`;`,
  )
  await db.run(
    sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`variant_display_card_swatches\`;`,
  )
}
