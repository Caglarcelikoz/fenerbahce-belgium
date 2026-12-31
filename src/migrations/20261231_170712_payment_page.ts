import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "payment_details" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"account_name" varchar NOT NULL,
  	"iban" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_title" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_amount" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_holder" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_account" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_reference" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_reference_hint" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_scan" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_on_phone" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_code" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_copy" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_copied" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_received" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_warn_first" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_warn_ends" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_warn_ended" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_wait" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_cash" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_done" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_done_text" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_exempt" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_not_ready" varchar;
  ALTER TABLE "messages" ADD COLUMN "account_changed_subject" varchar;
  ALTER TABLE "messages" ADD COLUMN "account_changed_text" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "payment_details" CASCADE;
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_title";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_amount";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_holder";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_account";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_reference";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_reference_hint";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_scan";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_on_phone";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_code";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_copy";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_copied";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_received";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_warn_first";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_warn_ends";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_warn_ended";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_wait";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_cash";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_done";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_done_text";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_exempt";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_not_ready";
  ALTER TABLE "messages" DROP COLUMN "account_changed_subject";
  ALTER TABLE "messages" DROP COLUMN "account_changed_text";`)
}
