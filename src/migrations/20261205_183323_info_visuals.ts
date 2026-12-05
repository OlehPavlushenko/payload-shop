// Migration: «Ілюстрація замість фото» (visual) on the blocks with a photo: Фото з перевагами, Фото / відео з текстом, Контакти.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`categories_blocks_image_text\` ADD \`visual\` text;`)
  await db.run(sql`ALTER TABLE \`categories_blocks_image_features\` ADD \`visual\` text;`)
  await db.run(sql`ALTER TABLE \`pages_blocks_image_features\` ADD \`visual\` text;`)
  await db.run(sql`ALTER TABLE \`pages_blocks_image_text\` ADD \`visual\` text;`)
  await db.run(sql`ALTER TABLE \`pages_blocks_contact\` ADD \`visual\` text;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_image_features\` ADD \`visual\` text;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_image_text\` ADD \`visual\` text;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_contact\` ADD \`visual\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`categories_blocks_image_text\` DROP COLUMN \`visual\`;`)
  await db.run(sql`ALTER TABLE \`categories_blocks_image_features\` DROP COLUMN \`visual\`;`)
  await db.run(sql`ALTER TABLE \`pages_blocks_image_features\` DROP COLUMN \`visual\`;`)
  await db.run(sql`ALTER TABLE \`pages_blocks_image_text\` DROP COLUMN \`visual\`;`)
  await db.run(sql`ALTER TABLE \`pages_blocks_contact\` DROP COLUMN \`visual\`;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_image_features\` DROP COLUMN \`visual\`;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_image_text\` DROP COLUMN \`visual\`;`)
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_contact\` DROP COLUMN \`visual\`;`)
}
