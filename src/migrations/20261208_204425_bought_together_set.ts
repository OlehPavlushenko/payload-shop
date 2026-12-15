import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`products\` ADD \`landing_supply\` text;`)
  await db.run(sql`ALTER TABLE \`products\` ADD \`no_set_discount\` integer;`)
  await db.run(sql`ALTER TABLE \`_products_v\` ADD \`version_landing_supply\` text;`)
  await db.run(sql`ALTER TABLE \`_products_v\` ADD \`version_no_set_discount\` integer;`)
  await db.run(
    sql`ALTER TABLE \`categories_rels\` ADD \`categories_id\` integer REFERENCES categories(id);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_rels_categories_id_idx\` ON \`categories_rels\` (\`categories_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`together_percent\` numeric;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_categories_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`products_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`products_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`INSERT INTO \`__new_categories_rels\`("id", "order", "parent_id", "path", "products_id") SELECT "id", "order", "parent_id", "path", "products_id" FROM \`categories_rels\`;`,
  )
  await db.run(sql`DROP TABLE \`categories_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new_categories_rels\` RENAME TO \`categories_rels\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`categories_rels_order_idx\` ON \`categories_rels\` (\`order\`);`)
  await db.run(
    sql`CREATE INDEX \`categories_rels_parent_idx\` ON \`categories_rels\` (\`parent_id\`);`,
  )
  await db.run(sql`CREATE INDEX \`categories_rels_path_idx\` ON \`categories_rels\` (\`path\`);`)
  await db.run(
    sql`CREATE INDEX \`categories_rels_products_id_idx\` ON \`categories_rels\` (\`products_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`products\` DROP COLUMN \`landing_supply\`;`)
  await db.run(sql`ALTER TABLE \`products\` DROP COLUMN \`no_set_discount\`;`)
  await db.run(sql`ALTER TABLE \`_products_v\` DROP COLUMN \`version_landing_supply\`;`)
  await db.run(sql`ALTER TABLE \`_products_v\` DROP COLUMN \`version_no_set_discount\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`together_percent\`;`)
}
