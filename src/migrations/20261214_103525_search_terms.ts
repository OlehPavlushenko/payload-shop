// Admin pass 2026-12-14: «Популярні запити» moved from «Шапка й меню» (header.searchTerms) to «Пошук на сайті»
// (search-panel.terms). Creates the table and copies the terms (when the search panel row exists); the old table stays.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`search_panel_terms\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`term\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`search_panel\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`search_panel_terms_order_idx\` ON \`search_panel_terms\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`search_panel_terms_parent_id_idx\` ON \`search_panel_terms\` (\`_parent_id\`);`,
  )
  await db.run(sql`INSERT INTO \`search_panel_terms\` (\`_order\`, \`_parent_id\`, \`id\`, \`term\`)
    SELECT h.\`_order\`, (SELECT \`id\` FROM \`search_panel\` ORDER BY \`id\` LIMIT 1), h.\`id\`, h.\`term\`
    FROM \`header_search_terms\` h
    WHERE EXISTS (SELECT 1 FROM \`search_panel\`) AND h.\`term\` IS NOT NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`search_panel_terms\`;`)
}
