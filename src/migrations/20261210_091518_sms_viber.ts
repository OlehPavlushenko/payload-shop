import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`sms_viber\` integer;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`sms_viber_sender\` text;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`sms_viber_only\` integer;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`sms_viber\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`sms_viber_sender\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`sms_viber_only\`;`)
}
