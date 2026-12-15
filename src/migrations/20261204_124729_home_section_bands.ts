import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(
    sql`ALTER TABLE \`categories_blocks_brands\` ADD \`background\` text DEFAULT 'none';`,
  )
  await db.run(
    sql`ALTER TABLE \`categories_blocks_product_list\` ADD \`background\` text DEFAULT 'none';`,
  )
  await db.run(
    sql`ALTER TABLE \`pages_blocks_short_videos\` ADD \`background\` text DEFAULT 'none';`,
  )
  await db.run(
    sql`ALTER TABLE \`pages_blocks_category_tiles\` ADD \`background\` text DEFAULT 'none';`,
  )
  await db.run(
    sql`ALTER TABLE \`pages_blocks_product_list\` ADD \`background\` text DEFAULT 'none';`,
  )
  await db.run(sql`ALTER TABLE \`pages_blocks_brands\` ADD \`background\` text DEFAULT 'none';`)
  await db.run(sql`ALTER TABLE \`pages_blocks_posts_list\` ADD \`background\` text DEFAULT 'none';`)
  await db.run(
    sql`ALTER TABLE \`_pages_v_blocks_short_videos\` ADD \`background\` text DEFAULT 'none';`,
  )
  await db.run(
    sql`ALTER TABLE \`_pages_v_blocks_category_tiles\` ADD \`background\` text DEFAULT 'none';`,
  )
  await db.run(
    sql`ALTER TABLE \`_pages_v_blocks_product_list\` ADD \`background\` text DEFAULT 'none';`,
  )
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_brands\` ADD \`background\` text DEFAULT 'none';`)
  await db.run(
    sql`ALTER TABLE \`_pages_v_blocks_posts_list\` ADD \`background\` text DEFAULT 'none';`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`categories_blocks_brands\` DROP COLUMN \`background\`;`)
  await db.run(sql`ALTER TABLE \`categories_blocks_product_list\` DROP COLUMN \`background\`;`)
  await db.run(sql`ALTER TABLE \`pages_blocks_short_videos\` DROP COLUMN \`background\`;`)
  await db.run(sql`ALTER TABLE \`pages_blocks_category_tiles\` DROP COLUMN \`background\`;`)
  await db.run(sql`ALTER TABLE \`pages_blocks_product_list\` DROP COLUMN \`background\`;`)
  await db.run(sql`ALTER TABLE \`pages_blocks_brands\` DROP COLUMN \`background\`;`)
  await db.run(sql`ALTER TABLE \`pages_blocks_posts_list\` DROP COLUMN \`background\`;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_short_videos\` DROP COLUMN \`background\`;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_category_tiles\` DROP COLUMN \`background\`;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_product_list\` DROP COLUMN \`background\`;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_brands\` DROP COLUMN \`background\`;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_posts_list\` DROP COLUMN \`background\`;`)
}
