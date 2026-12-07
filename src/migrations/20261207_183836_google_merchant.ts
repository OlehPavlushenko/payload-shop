// Migration: the «Google Merchant Center» global (google-merchant): Merchant ID, API data source, sync memory (json).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`google_merchant\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`merchant_id\` text,
  	\`data_source\` text,
  	\`sent\` text,
  	\`status\` text,
  	\`last_push\` text,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`google_merchant\`;`)
}
