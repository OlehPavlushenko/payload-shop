// Migration timeline_visual: the Timeline block's «Ілюстрація зліва» (visual: growth) — one text column in each
// timeline block table (pages, their versions, category layouts). Uses @payloadcms/db-sqlite.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`categories_blocks_timeline\` ADD \`visual\` text;`)
  await db.run(sql`ALTER TABLE \`pages_blocks_timeline\` ADD \`visual\` text;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_timeline\` ADD \`visual\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`categories_blocks_timeline\` DROP COLUMN \`visual\`;`)
  await db.run(sql`ALTER TABLE \`pages_blocks_timeline\` DROP COLUMN \`visual\`;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_timeline\` DROP COLUMN \`visual\`;`)
}
