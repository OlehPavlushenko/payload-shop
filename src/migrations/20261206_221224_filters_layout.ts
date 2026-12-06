// Migration: «Фільтри каталогу» get «Де фільтри на компʼютері» (layout: column or a bar above the grid). Generated
// by payload migrate:create.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`catalog_filters\` ADD \`layout\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`catalog_filters\` DROP COLUMN \`layout\`;`)
}
