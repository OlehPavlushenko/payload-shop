// Migration: categories get «Категорії маркетплейсів» (marketplaces.google / prom / rozetka) for the product feeds.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`categories\` ADD \`marketplaces_google\` numeric;`)
  await db.run(sql`ALTER TABLE \`categories\` ADD \`marketplaces_prom\` text;`)
  await db.run(sql`ALTER TABLE \`categories\` ADD \`marketplaces_rozetka\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`categories\` DROP COLUMN \`marketplaces_google\`;`)
  await db.run(sql`ALTER TABLE \`categories\` DROP COLUMN \`marketplaces_prom\`;`)
  await db.run(sql`ALTER TABLE \`categories\` DROP COLUMN \`marketplaces_rozetka\`;`)
}
