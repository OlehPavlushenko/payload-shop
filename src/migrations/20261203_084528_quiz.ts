// The product-finder quiz: the «Підбір за 30 секунд» global (questions, answers with filter values) and the
// «Підбір (квіз)» teaser block on pages.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`pages_blocks_quiz_teaser\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`heading\` text DEFAULT 'Не знаєте, з чого почати?',
  	\`text\` text DEFAULT 'Дайте відповідь на 3 питання — і ми підберемо продукти саме під вас.',
  	\`button_label\` text DEFAULT 'Пройти підбір',
  	\`image_id\` integer,
  	\`block_name\` text,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`pages_blocks_quiz_teaser_order_idx\` ON \`pages_blocks_quiz_teaser\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_quiz_teaser_parent_id_idx\` ON \`pages_blocks_quiz_teaser\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_quiz_teaser_path_idx\` ON \`pages_blocks_quiz_teaser\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_quiz_teaser_image_idx\` ON \`pages_blocks_quiz_teaser\` (\`image_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`_pages_v_blocks_quiz_teaser\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`heading\` text DEFAULT 'Не знаєте, з чого почати?',
  	\`text\` text DEFAULT 'Дайте відповідь на 3 питання — і ми підберемо продукти саме під вас.',
  	\`button_label\` text DEFAULT 'Пройти підбір',
  	\`image_id\` integer,
  	\`_uuid\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_pages_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_quiz_teaser_order_idx\` ON \`_pages_v_blocks_quiz_teaser\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_quiz_teaser_parent_id_idx\` ON \`_pages_v_blocks_quiz_teaser\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_quiz_teaser_path_idx\` ON \`_pages_v_blocks_quiz_teaser\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_quiz_teaser_image_idx\` ON \`_pages_v_blocks_quiz_teaser\` (\`image_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`quiz_questions_answers_purposes\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` text NOT NULL,
  	\`value\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`quiz_questions_answers\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`quiz_questions_answers_purposes_order_idx\` ON \`quiz_questions_answers_purposes\` (\`order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`quiz_questions_answers_purposes_parent_idx\` ON \`quiz_questions_answers_purposes\` (\`parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`quiz_questions_answers_forms\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` text NOT NULL,
  	\`value\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`quiz_questions_answers\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`quiz_questions_answers_forms_order_idx\` ON \`quiz_questions_answers_forms\` (\`order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`quiz_questions_answers_forms_parent_idx\` ON \`quiz_questions_answers_forms\` (\`parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`quiz_questions_answers_features\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` text NOT NULL,
  	\`value\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`quiz_questions_answers\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`quiz_questions_answers_features_order_idx\` ON \`quiz_questions_answers_features\` (\`order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`quiz_questions_answers_features_parent_idx\` ON \`quiz_questions_answers_features\` (\`parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`quiz_questions_answers\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`label\` text NOT NULL,
  	\`max_price\` numeric,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`quiz_questions\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`quiz_questions_answers_order_idx\` ON \`quiz_questions_answers\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`quiz_questions_answers_parent_id_idx\` ON \`quiz_questions_answers\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`quiz_questions\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`question\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`quiz\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`quiz_questions_order_idx\` ON \`quiz_questions\` (\`_order\`);`)
  await db.run(
    sql`CREATE INDEX \`quiz_questions_parent_id_idx\` ON \`quiz_questions\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`quiz\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`enabled\` integer DEFAULT true,
  	\`title\` text DEFAULT 'Підбір за 30 секунд',
  	\`results\` numeric DEFAULT 4,
  	\`intro\` text DEFAULT 'Дайте відповідь на 3 питання — підберемо те, що підійде саме вам.',
  	\`promo_code\` text,
  	\`promo_text\` text DEFAULT 'Залиште email — і отримайте −10% на перше замовлення',
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`pages_blocks_quiz_teaser\`;`)
  await db.run(sql`DROP TABLE \`_pages_v_blocks_quiz_teaser\`;`)
  await db.run(sql`DROP TABLE \`quiz_questions_answers_purposes\`;`)
  await db.run(sql`DROP TABLE \`quiz_questions_answers_forms\`;`)
  await db.run(sql`DROP TABLE \`quiz_questions_answers_features\`;`)
  await db.run(sql`DROP TABLE \`quiz_questions_answers\`;`)
  await db.run(sql`DROP TABLE \`quiz_questions\`;`)
  await db.run(sql`DROP TABLE \`quiz\`;`)
}
