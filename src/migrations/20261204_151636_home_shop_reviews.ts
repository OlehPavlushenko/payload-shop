import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`pages_blocks_reviews_wall\` ADD \`source\` text DEFAULT 'manual';`)
  await db.run(sql`ALTER TABLE \`pages_blocks_reviews_wall\` ADD \`limit\` numeric DEFAULT 8;`)
  await db.run(
    sql`ALTER TABLE \`_pages_v_blocks_reviews_wall\` ADD \`source\` text DEFAULT 'manual';`,
  )
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_reviews_wall\` ADD \`limit\` numeric DEFAULT 8;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`pages_blocks_reviews_wall\` DROP COLUMN \`source\`;`)
  await db.run(sql`ALTER TABLE \`pages_blocks_reviews_wall\` DROP COLUMN \`limit\`;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_reviews_wall\` DROP COLUMN \`source\`;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_reviews_wall\` DROP COLUMN \`limit\`;`)
}
