import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`course_pieces\` integer;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`course_guarantee\` text;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`course_guarantee_link\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`course_pieces\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`course_guarantee\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`course_guarantee_link\`;`)
}
