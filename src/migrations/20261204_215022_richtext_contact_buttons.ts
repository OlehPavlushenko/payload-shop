// Migration: «Кнопки Telegram і Viber» on the rich text section (contact_buttons) for pages and categories.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(
    sql`ALTER TABLE \`categories_blocks_rich_text_block\` ADD \`contact_buttons\` integer;`,
  )
  await db.run(sql`ALTER TABLE \`pages_blocks_rich_text_block\` ADD \`contact_buttons\` integer;`)
  await db.run(
    sql`ALTER TABLE \`_pages_v_blocks_rich_text_block\` ADD \`contact_buttons\` integer;`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(
    sql`ALTER TABLE \`categories_blocks_rich_text_block\` DROP COLUMN \`contact_buttons\`;`,
  )
  await db.run(sql`ALTER TABLE \`pages_blocks_rich_text_block\` DROP COLUMN \`contact_buttons\`;`)
  await db.run(
    sql`ALTER TABLE \`_pages_v_blocks_rich_text_block\` DROP COLUMN \`contact_buttons\`;`,
  )
}
