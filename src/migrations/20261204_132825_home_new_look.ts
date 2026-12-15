import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`pages_blocks_category_tiles\` ADD \`layout\` text DEFAULT 'grid';`)
  await db.run(sql`ALTER TABLE \`pages_blocks_posts_list\` ADD \`layout\` text DEFAULT 'grid';`)
  await db.run(
    sql`ALTER TABLE \`_pages_v_blocks_category_tiles\` ADD \`layout\` text DEFAULT 'grid';`,
  )
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_posts_list\` ADD \`layout\` text DEFAULT 'grid';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`pages_blocks_category_tiles\` DROP COLUMN \`layout\`;`)
  await db.run(sql`ALTER TABLE \`pages_blocks_posts_list\` DROP COLUMN \`layout\`;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_category_tiles\` DROP COLUMN \`layout\`;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_posts_list\` DROP COLUMN \`layout\`;`)
}
