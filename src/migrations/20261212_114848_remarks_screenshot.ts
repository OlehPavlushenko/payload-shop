// Migration: «Зауваження» keep the screenshot taken on «Надіслати» (remarks.shot, a JPEG data URL) and its flag has_shot.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`remarks\` ADD \`shot\` text;`)
  await db.run(sql`ALTER TABLE \`remarks\` ADD \`has_shot\` integer;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`remarks\` DROP COLUMN \`shot\`;`)
  await db.run(sql`ALTER TABLE \`remarks\` DROP COLUMN \`has_shot\`;`)
}
