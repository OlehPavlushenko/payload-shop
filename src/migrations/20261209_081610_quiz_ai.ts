import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`quiz\` ADD \`ai_enabled\` integer;`)
  await db.run(sql`ALTER TABLE \`quiz\` ADD \`ai_note\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`quiz\` DROP COLUMN \`ai_enabled\`;`)
  await db.run(sql`ALTER TABLE \`quiz\` DROP COLUMN \`ai_note\`;`)
}
