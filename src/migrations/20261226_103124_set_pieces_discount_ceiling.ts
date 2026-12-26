import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`products\` ADD \`set_pieces\` numeric;`)
  await db.run(sql`ALTER TABLE \`_products_v\` ADD \`version_set_pieces\` numeric;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`max_discount_percent\` numeric;`)
  await db.run(sql`ALTER TABLE \`bundles_builders\` ADD \`count_cart\` integer;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`products\` DROP COLUMN \`set_pieces\`;`)
  await db.run(sql`ALTER TABLE \`_products_v\` DROP COLUMN \`version_set_pieces\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`max_discount_percent\`;`)
  await db.run(sql`ALTER TABLE \`bundles_builders\` DROP COLUMN \`count_cart\`;`)
}
