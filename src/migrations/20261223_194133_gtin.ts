import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`products\` ADD \`meta_gtin\` text;`)
  await db.run(sql`ALTER TABLE \`_products_v\` ADD \`version_meta_gtin\` text;`)
  await db.run(sql`ALTER TABLE \`variants\` ADD \`gtin\` text;`)
  await db.run(sql`ALTER TABLE \`_variants_v\` ADD \`version_gtin\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`products\` DROP COLUMN \`meta_gtin\`;`)
  await db.run(sql`ALTER TABLE \`_products_v\` DROP COLUMN \`version_meta_gtin\`;`)
  await db.run(sql`ALTER TABLE \`variants\` DROP COLUMN \`gtin\`;`)
  await db.run(sql`ALTER TABLE \`_variants_v\` DROP COLUMN \`version_gtin\`;`)
}
