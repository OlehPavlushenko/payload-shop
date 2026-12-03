// The wheel's personal codes: Discounts.onlyEmail (a code that works only with one e-mail) and Subscribers.wheel
// (when the address spun, the prize, the personal code, the segment) for «one spin per address».
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`discounts\` ADD \`only_email\` text;`)
  await db.run(sql`CREATE INDEX \`discounts_only_email_idx\` ON \`discounts\` (\`only_email\`);`)
  await db.run(sql`ALTER TABLE \`subscribers\` ADD \`wheel_spun_at\` text;`)
  await db.run(sql`ALTER TABLE \`subscribers\` ADD \`wheel_prize\` text;`)
  await db.run(sql`ALTER TABLE \`subscribers\` ADD \`wheel_code\` text;`)
  await db.run(sql`ALTER TABLE \`subscribers\` ADD \`wheel_segment\` numeric;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP INDEX \`discounts_only_email_idx\`;`)
  await db.run(sql`ALTER TABLE \`discounts\` DROP COLUMN \`only_email\`;`)
  await db.run(sql`ALTER TABLE \`subscribers\` DROP COLUMN \`wheel_spun_at\`;`)
  await db.run(sql`ALTER TABLE \`subscribers\` DROP COLUMN \`wheel_prize\`;`)
  await db.run(sql`ALTER TABLE \`subscribers\` DROP COLUMN \`wheel_code\`;`)
  await db.run(sql`ALTER TABLE \`subscribers\` DROP COLUMN \`wheel_segment\`;`)
}
