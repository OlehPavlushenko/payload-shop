// Refunds («Повернення коштів», lib/checkout/refund.server): the orders_refunds table — each refund with its lines,
// money / certificate / bonus parts, how, the WayForPay answer and the return receipt. The new status values
// («Частково повернене», «Частково повернуто») are select options: no column change.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`orders_refunds\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`at\` text,
  	\`by\` text,
  	\`reason\` text,
  	\`method\` text,
  	\`lines\` text,
  	\`goods\` numeric,
  	\`money\` numeric,
  	\`gift\` numeric,
  	\`bonus\` numeric,
  	\`bonus_void\` numeric,
  	\`wfp_status\` text,
  	\`restocked\` integer,
  	\`receipt_id\` text,
  	\`receipt_fiscal_code\` text,
  	\`receipt_url\` text,
  	\`receipt_error\` text,
  	\`comment\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`orders_refunds_order_idx\` ON \`orders_refunds\` (\`_order\`);`)
  await db.run(
    sql`CREATE INDEX \`orders_refunds_parent_id_idx\` ON \`orders_refunds\` (\`_parent_id\`);`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`orders_refunds\`;`)
}
