// Migration: «Накладений платіж: захист від відмов» — orders.payment prepay / prepaid / risk and the
// CheckoutSettings.codGuard fields (plain new columns).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`orders\` ADD \`payment_prepay\` numeric;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`payment_prepaid\` numeric;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`payment_risk\` text;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`cod_guard_prepay\` numeric;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`cod_guard_prepay_for\` text;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`cod_guard_max_amount\` numeric;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`cod_guard_refusals\` numeric;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` ADD \`cod_guard_risk_from\` numeric;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`payment_prepay\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`payment_prepaid\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`payment_risk\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`cod_guard_prepay\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`cod_guard_prepay_for\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`cod_guard_max_amount\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`cod_guard_refusals\`;`)
  await db.run(sql`ALTER TABLE \`checkout_settings\` DROP COLUMN \`cod_guard_risk_from\`;`)
}
