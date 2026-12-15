// Migration: «Повідомити про наявність» by e-mail — product_watches.chat becomes optional and gets an email column
// (rebuilt table). Hand-fixed: the generated copy selected "email" from the old table, which has no such column.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_product_watches\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`product_id\` integer NOT NULL,
  	\`kind\` text NOT NULL,
  	\`chat\` text,
  	\`email\` text,
  	\`price\` numeric,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(
    sql`INSERT INTO \`__new_product_watches\`("id", "product_id", "kind", "chat", "email", "price", "updated_at", "created_at") SELECT "id", "product_id", "kind", "chat", NULL, "price", "updated_at", "created_at" FROM \`product_watches\`;`,
  )
  await db.run(sql`DROP TABLE \`product_watches\`;`)
  await db.run(sql`ALTER TABLE \`__new_product_watches\` RENAME TO \`product_watches\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(
    sql`CREATE INDEX \`product_watches_product_idx\` ON \`product_watches\` (\`product_id\`);`,
  )
  await db.run(sql`CREATE INDEX \`product_watches_kind_idx\` ON \`product_watches\` (\`kind\`);`)
  await db.run(sql`CREATE INDEX \`product_watches_chat_idx\` ON \`product_watches\` (\`chat\`);`)
  await db.run(sql`CREATE INDEX \`product_watches_email_idx\` ON \`product_watches\` (\`email\`);`)
  await db.run(
    sql`CREATE INDEX \`product_watches_updated_at_idx\` ON \`product_watches\` (\`updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`product_watches_created_at_idx\` ON \`product_watches\` (\`created_at\`);`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_product_watches\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`product_id\` integer NOT NULL,
  	\`kind\` text NOT NULL,
  	\`chat\` text NOT NULL,
  	\`price\` numeric,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(
    sql`INSERT INTO \`__new_product_watches\`("id", "product_id", "kind", "chat", "price", "updated_at", "created_at") SELECT "id", "product_id", "kind", "chat", "price", "updated_at", "created_at" FROM \`product_watches\`;`,
  )
  await db.run(sql`DROP TABLE \`product_watches\`;`)
  await db.run(sql`ALTER TABLE \`__new_product_watches\` RENAME TO \`product_watches\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(
    sql`CREATE INDEX \`product_watches_product_idx\` ON \`product_watches\` (\`product_id\`);`,
  )
  await db.run(sql`CREATE INDEX \`product_watches_kind_idx\` ON \`product_watches\` (\`kind\`);`)
  await db.run(sql`CREATE INDEX \`product_watches_chat_idx\` ON \`product_watches\` (\`chat\`);`)
  await db.run(
    sql`CREATE INDEX \`product_watches_updated_at_idx\` ON \`product_watches\` (\`updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`product_watches_created_at_idx\` ON \`product_watches\` (\`created_at\`);`,
  )
}
