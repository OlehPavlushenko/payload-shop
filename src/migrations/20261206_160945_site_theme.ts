// Migration: the «Тема сайту» global (globals/SiteTheme) — its table site_theme (preset, accent, radius).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`site_theme\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`preset\` text,
  	\`accent\` text,
  	\`radius\` text,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`site_theme\`;`)
}
