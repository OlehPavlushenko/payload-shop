// Data only (admin pass 2026-12-14): «Один раз на покупця» is folded into «Разів на покупця» = 1 in the admin. Discounts
// that had the checkbox get the limit 1 (the engine reads both the same, lib/discounts/server); the wheel's personal
// codes keep their checkbox. The discounts list's saved column choice is reset so the new «Де використовується» column shows.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`UPDATE \`discounts\` SET \`per_customer_limit\` = 1
    WHERE \`once_per_customer\` = 1 AND \`only_email\` IS NULL AND (\`per_customer_limit\` IS NULL OR \`per_customer_limit\` = 0);`)
  await db.run(
    sql`DELETE FROM \`payload_preferences_rels\` WHERE \`parent_id\` IN (SELECT \`id\` FROM \`payload_preferences\` WHERE \`key\` = 'collection-discounts');`,
  )
  await db.run(sql`DELETE FROM \`payload_preferences\` WHERE \`key\` = 'collection-discounts';`)
}

export async function down(_: MigrateDownArgs): Promise<void> {
  // Nothing to undo: the checkbox stays set as well
}
