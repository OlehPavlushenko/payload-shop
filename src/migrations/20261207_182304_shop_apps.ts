// Migration: the «Додатки» global (shop-apps): the owner's on/off choice per app, one json column.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`shop_apps\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`enabled\` text,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`shop_apps\`;`)
}
