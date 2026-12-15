import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(
    sql`ALTER TABLE \`categories_blocks_product_list\` ADD \`bento_video_id\` integer REFERENCES media(id);`,
  )
  await db.run(
    sql`ALTER TABLE \`categories_blocks_product_list\` ADD \`bento_poster_id\` integer REFERENCES media(id);`,
  )
  await db.run(sql`ALTER TABLE \`categories_blocks_product_list\` ADD \`bento_title\` text;`)
  await db.run(
    sql`ALTER TABLE \`categories_blocks_product_list\` ADD \`bento_product_id\` integer REFERENCES products(id);`,
  )
  await db.run(
    sql`ALTER TABLE \`categories_blocks_product_list\` ADD \`bento_show_review\` integer DEFAULT true;`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_product_list_bento_bento_video_idx\` ON \`categories_blocks_product_list\` (\`bento_video_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_product_list_bento_bento_poster_idx\` ON \`categories_blocks_product_list\` (\`bento_poster_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_product_list_bento_bento_product_idx\` ON \`categories_blocks_product_list\` (\`bento_product_id\`);`,
  )
  await db.run(
    sql`ALTER TABLE \`pages_blocks_product_list\` ADD \`bento_video_id\` integer REFERENCES media(id);`,
  )
  await db.run(
    sql`ALTER TABLE \`pages_blocks_product_list\` ADD \`bento_poster_id\` integer REFERENCES media(id);`,
  )
  await db.run(sql`ALTER TABLE \`pages_blocks_product_list\` ADD \`bento_title\` text;`)
  await db.run(
    sql`ALTER TABLE \`pages_blocks_product_list\` ADD \`bento_product_id\` integer REFERENCES products(id);`,
  )
  await db.run(
    sql`ALTER TABLE \`pages_blocks_product_list\` ADD \`bento_show_review\` integer DEFAULT true;`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_product_list_bento_bento_video_idx\` ON \`pages_blocks_product_list\` (\`bento_video_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_product_list_bento_bento_poster_idx\` ON \`pages_blocks_product_list\` (\`bento_poster_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_product_list_bento_bento_product_idx\` ON \`pages_blocks_product_list\` (\`bento_product_id\`);`,
  )
  await db.run(
    sql`ALTER TABLE \`_pages_v_blocks_product_list\` ADD \`bento_video_id\` integer REFERENCES media(id);`,
  )
  await db.run(
    sql`ALTER TABLE \`_pages_v_blocks_product_list\` ADD \`bento_poster_id\` integer REFERENCES media(id);`,
  )
  await db.run(sql`ALTER TABLE \`_pages_v_blocks_product_list\` ADD \`bento_title\` text;`)
  await db.run(
    sql`ALTER TABLE \`_pages_v_blocks_product_list\` ADD \`bento_product_id\` integer REFERENCES products(id);`,
  )
  await db.run(
    sql`ALTER TABLE \`_pages_v_blocks_product_list\` ADD \`bento_show_review\` integer DEFAULT true;`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_product_list_bento_bento_video_idx\` ON \`_pages_v_blocks_product_list\` (\`bento_video_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_product_list_bento_bento_poster_idx\` ON \`_pages_v_blocks_product_list\` (\`bento_poster_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_product_list_bento_bento_product_idx\` ON \`_pages_v_blocks_product_list\` (\`bento_product_id\`);`,
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_categories_blocks_product_list\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`eyebrow\` text,
  	\`heading\` text,
  	\`link_label\` text,
  	\`category_id\` integer NOT NULL,
  	\`layout\` text DEFAULT 'slider',
  	\`limit\` numeric DEFAULT 8,
  	\`text\` text,
  	\`image_id\` integer,
  	\`background\` text DEFAULT 'none',
  	\`block_name\` text,
  	FOREIGN KEY (\`category_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`INSERT INTO \`__new_categories_blocks_product_list\`("_order", "_parent_id", "_path", "id", "eyebrow", "heading", "link_label", "category_id", "layout", "limit", "text", "image_id", "background", "block_name") SELECT "_order", "_parent_id", "_path", "id", "eyebrow", "heading", "link_label", "category_id", "layout", "limit", "text", "image_id", "background", "block_name" FROM \`categories_blocks_product_list\`;`,
  )
  await db.run(sql`DROP TABLE \`categories_blocks_product_list\`;`)
  await db.run(
    sql`ALTER TABLE \`__new_categories_blocks_product_list\` RENAME TO \`categories_blocks_product_list\`;`,
  )
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(
    sql`CREATE INDEX \`categories_blocks_product_list_order_idx\` ON \`categories_blocks_product_list\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_product_list_parent_id_idx\` ON \`categories_blocks_product_list\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_product_list_path_idx\` ON \`categories_blocks_product_list\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_product_list_category_idx\` ON \`categories_blocks_product_list\` (\`category_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`categories_blocks_product_list_image_idx\` ON \`categories_blocks_product_list\` (\`image_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`__new_pages_blocks_product_list\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`eyebrow\` text,
  	\`heading\` text,
  	\`link_label\` text,
  	\`category_id\` integer,
  	\`layout\` text DEFAULT 'slider',
  	\`limit\` numeric DEFAULT 8,
  	\`text\` text,
  	\`image_id\` integer,
  	\`background\` text DEFAULT 'none',
  	\`block_name\` text,
  	FOREIGN KEY (\`category_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`INSERT INTO \`__new_pages_blocks_product_list\`("_order", "_parent_id", "_path", "id", "eyebrow", "heading", "link_label", "category_id", "layout", "limit", "text", "image_id", "background", "block_name") SELECT "_order", "_parent_id", "_path", "id", "eyebrow", "heading", "link_label", "category_id", "layout", "limit", "text", "image_id", "background", "block_name" FROM \`pages_blocks_product_list\`;`,
  )
  await db.run(sql`DROP TABLE \`pages_blocks_product_list\`;`)
  await db.run(
    sql`ALTER TABLE \`__new_pages_blocks_product_list\` RENAME TO \`pages_blocks_product_list\`;`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_product_list_order_idx\` ON \`pages_blocks_product_list\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_product_list_parent_id_idx\` ON \`pages_blocks_product_list\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_product_list_path_idx\` ON \`pages_blocks_product_list\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_product_list_category_idx\` ON \`pages_blocks_product_list\` (\`category_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`pages_blocks_product_list_image_idx\` ON \`pages_blocks_product_list\` (\`image_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`__new__pages_v_blocks_product_list\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`_path\` text NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`eyebrow\` text,
  	\`heading\` text,
  	\`link_label\` text,
  	\`category_id\` integer,
  	\`layout\` text DEFAULT 'slider',
  	\`limit\` numeric DEFAULT 8,
  	\`text\` text,
  	\`image_id\` integer,
  	\`background\` text DEFAULT 'none',
  	\`_uuid\` text,
  	\`block_name\` text,
  	FOREIGN KEY (\`category_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_pages_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`INSERT INTO \`__new__pages_v_blocks_product_list\`("_order", "_parent_id", "_path", "id", "eyebrow", "heading", "link_label", "category_id", "layout", "limit", "text", "image_id", "background", "_uuid", "block_name") SELECT "_order", "_parent_id", "_path", "id", "eyebrow", "heading", "link_label", "category_id", "layout", "limit", "text", "image_id", "background", "_uuid", "block_name" FROM \`_pages_v_blocks_product_list\`;`,
  )
  await db.run(sql`DROP TABLE \`_pages_v_blocks_product_list\`;`)
  await db.run(
    sql`ALTER TABLE \`__new__pages_v_blocks_product_list\` RENAME TO \`_pages_v_blocks_product_list\`;`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_product_list_order_idx\` ON \`_pages_v_blocks_product_list\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_product_list_parent_id_idx\` ON \`_pages_v_blocks_product_list\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_product_list_path_idx\` ON \`_pages_v_blocks_product_list\` (\`_path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_product_list_category_idx\` ON \`_pages_v_blocks_product_list\` (\`category_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_pages_v_blocks_product_list_image_idx\` ON \`_pages_v_blocks_product_list\` (\`image_id\`);`,
  )
}
