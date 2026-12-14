// Quiz questions get a type (need / form / budget) so an answer shows only its own field (admin pass 2026-12-14); existing questions are typed from their answers.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`quiz_questions\` ADD \`kind\` text;`)
  // Existing questions get their type from what their answers already use (budget: a price, form: release forms)
  await db.run(sql`UPDATE \`quiz_questions\` SET \`kind\` = CASE
    WHEN EXISTS (SELECT 1 FROM \`quiz_questions_answers\` a WHERE a.\`_parent_id\` = \`quiz_questions\`.\`id\` AND a.\`max_price\` IS NOT NULL) THEN 'budget'
    WHEN EXISTS (SELECT 1 FROM \`quiz_questions_answers\` a JOIN \`quiz_questions_answers_forms\` f ON f.\`parent_id\` = a.\`id\` WHERE a.\`_parent_id\` = \`quiz_questions\`.\`id\`) THEN 'form'
    ELSE 'need' END;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`quiz_questions\` DROP COLUMN \`kind\`;`)
}
