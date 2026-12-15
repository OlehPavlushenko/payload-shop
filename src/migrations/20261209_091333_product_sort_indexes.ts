import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE INDEX \`products_title_idx\` ON \`products\` (\`title\`);`)
  await db.run(
    sql`CREATE INDEX \`products_price_in_u_a_h_idx\` ON \`products\` (\`price_in_u_a_h\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_products_v_version_version_title_idx\` ON \`_products_v\` (\`version_title\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_products_v_version_version_price_in_u_a_h_idx\` ON \`_products_v\` (\`version_price_in_u_a_h\`);`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP INDEX \`products_title_idx\`;`)
  await db.run(sql`DROP INDEX \`products_price_in_u_a_h_idx\`;`)
  await db.run(sql`DROP INDEX \`_products_v_version_version_title_idx\`;`)
  await db.run(sql`DROP INDEX \`_products_v_version_version_price_in_u_a_h_idx\`;`)
}
