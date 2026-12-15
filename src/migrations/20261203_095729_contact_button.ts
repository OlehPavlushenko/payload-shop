// The floating contact button's settings on the Footer global: on/off, the hint and the channels (their own table).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`footer_contact_button_channels\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`value\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`footer\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`footer_contact_button_channels_order_idx\` ON \`footer_contact_button_channels\` (\`order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`footer_contact_button_channels_parent_idx\` ON \`footer_contact_button_channels\` (\`parent_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`footer\` ADD \`contact_button_enabled\` integer DEFAULT true;`)
  await db.run(
    sql`ALTER TABLE \`footer\` ADD \`contact_button_label\` text DEFAULT 'Напишіть нам';`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`footer_contact_button_channels\`;`)
  await db.run(sql`ALTER TABLE \`footer\` DROP COLUMN \`contact_button_enabled\`;`)
  await db.run(sql`ALTER TABLE \`footer\` DROP COLUMN \`contact_button_label\`;`)
}
