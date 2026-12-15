// Switchable features (plugins/features): the wheel's tab is hidden by a condition when «popups» is off, so its
// segments' label / code / chance columns become nullable (Payload still requires them while the tab is shown).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_promo_wheel_segments\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`label\` text,
  	\`code\` text,
  	\`weight\` numeric DEFAULT 10,
  	\`empty\` integer,
  	\`color\` text DEFAULT '#6a9a5f',
  	\`text_color\` text DEFAULT '#ffffff',
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`promo\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`INSERT INTO \`__new_promo_wheel_segments\`("_order", "_parent_id", "id", "label", "code", "weight", "empty", "color", "text_color") SELECT "_order", "_parent_id", "id", "label", "code", "weight", "empty", "color", "text_color" FROM \`promo_wheel_segments\`;`,
  )
  await db.run(sql`DROP TABLE \`promo_wheel_segments\`;`)
  await db.run(sql`ALTER TABLE \`__new_promo_wheel_segments\` RENAME TO \`promo_wheel_segments\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(
    sql`CREATE INDEX \`promo_wheel_segments_order_idx\` ON \`promo_wheel_segments\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`promo_wheel_segments_parent_id_idx\` ON \`promo_wheel_segments\` (\`_parent_id\`);`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_promo_wheel_segments\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`label\` text NOT NULL,
  	\`code\` text NOT NULL,
  	\`weight\` numeric DEFAULT 10 NOT NULL,
  	\`empty\` integer,
  	\`color\` text DEFAULT '#6a9a5f',
  	\`text_color\` text DEFAULT '#ffffff',
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`promo\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`INSERT INTO \`__new_promo_wheel_segments\`("_order", "_parent_id", "id", "label", "code", "weight", "empty", "color", "text_color") SELECT "_order", "_parent_id", "id", "label", "code", "weight", "empty", "color", "text_color" FROM \`promo_wheel_segments\`;`,
  )
  await db.run(sql`DROP TABLE \`promo_wheel_segments\`;`)
  await db.run(sql`ALTER TABLE \`__new_promo_wheel_segments\` RENAME TO \`promo_wheel_segments\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(
    sql`CREATE INDEX \`promo_wheel_segments_order_idx\` ON \`promo_wheel_segments\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`promo_wheel_segments_parent_id_idx\` ON \`promo_wheel_segments\` (\`_parent_id\`);`,
  )
}
