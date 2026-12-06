// Migration: bundle builders take repeats («Один товар — до N шт.», bundles_builders.repeat) and products with variants (.variants).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`bundles_builders\` ADD \`repeat\` numeric;`)
  await db.run(sql`ALTER TABLE \`bundles_builders\` ADD \`variants\` integer;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`bundles_builders\` DROP COLUMN \`repeat\`;`)
  await db.run(sql`ALTER TABLE \`bundles_builders\` DROP COLUMN \`variants\`;`)
}
