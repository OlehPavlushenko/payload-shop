// Migration: «Коротка назва» of a bundle builder (bundles_builders.short) — the switch between sets on /bundle/<slug>.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`bundles_builders\` ADD \`short\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`bundles_builders\` DROP COLUMN \`short\`;`)
}
