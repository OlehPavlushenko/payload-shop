import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`shop_import\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`state\` text,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
  await db.run(sql`ALTER TABLE \`products\` ADD \`import_key\` text;`)
  await db.run(sql`CREATE INDEX \`products_import_key_idx\` ON \`products\` (\`import_key\`);`)
  await db.run(sql`ALTER TABLE \`_products_v\` ADD \`version_import_key\` text;`)
  await db.run(
    sql`CREATE INDEX \`_products_v_version_version_import_key_idx\` ON \`_products_v\` (\`version_import_key\`);`,
  )
  await db.run(sql`ALTER TABLE \`categories\` ADD \`import_key\` text;`)
  await db.run(sql`CREATE INDEX \`categories_import_key_idx\` ON \`categories\` (\`import_key\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`shop_import\`;`)
  await db.run(sql`DROP INDEX \`products_import_key_idx\`;`)
  await db.run(sql`ALTER TABLE \`products\` DROP COLUMN \`import_key\`;`)
  await db.run(sql`DROP INDEX \`_products_v_version_version_import_key_idx\`;`)
  await db.run(sql`ALTER TABLE \`_products_v\` DROP COLUMN \`version_import_key\`;`)
  await db.run(sql`DROP INDEX \`categories_import_key_idx\`;`)
  await db.run(sql`ALTER TABLE \`categories\` DROP COLUMN \`import_key\`;`)
}
