// Suppliers: «Створювати нові товари з прайсу чернетками» (create_new) and the column names for a new product's
// description and photos in CSV / Excel price lists (columns_description, columns_image).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`suppliers\` ADD \`columns_description\` text;`)
  await db.run(sql`ALTER TABLE \`suppliers\` ADD \`columns_image\` text;`)
  await db.run(sql`ALTER TABLE \`suppliers\` ADD \`create_new\` integer;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`suppliers\` DROP COLUMN \`columns_description\`;`)
  await db.run(sql`ALTER TABLE \`suppliers\` DROP COLUMN \`columns_image\`;`)
  await db.run(sql`ALTER TABLE \`suppliers\` DROP COLUMN \`create_new\`;`)
}
