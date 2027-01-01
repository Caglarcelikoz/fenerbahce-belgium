import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'card-renewed' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'changed-own' BEFORE 'identity-deleted';
  CREATE TABLE "member_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "member_texts_locales" (
  	"ca_title" varchar,
  	"ca_show" varchar,
  	"ca_door" varchar,
  	"ca_no_photo" varchar,
  	"ca_until" varchar,
  	"ca_ended" varchar,
  	"ca_checked" varchar,
  	"ca_checking" varchar,
  	"ca_offline" varchar,
  	"ca_offline_text" varchar,
  	"ca_retry" varchar,
  	"ca_same" varchar,
  	"ca_home" varchar,
  	"ca_home_iphone" varchar,
  	"ca_home_android" varchar,
  	"ca_home_sign_in" varchar,
  	"ca_app" varchar,
  	"ca_public_title" varchar,
  	"ca_public_text" varchar,
  	"ms_periods" varchar,
  	"ms_no_periods" varchar,
  	"ms_payments" varchar,
  	"ms_no_payments" varchar,
  	"ms_bank" varchar,
  	"ms_cash" varchar,
  	"ms_part" varchar,
  	"ms_reversed" varchar,
  	"ms_support" varchar,
  	"ms_fee" varchar,
  	"ms_standard" varchar,
  	"ms_women" varchar,
  	"ms_youth" varchar,
  	"ms_board" varchar,
  	"ms_business" varchar,
  	"ms_child" varchar,
  	"ow_data" varchar,
  	"ow_board" varchar,
  	"ow_name" varchar,
  	"ow_contact" varchar,
  	"ow_language" varchar,
  	"ow_save" varchar,
  	"ow_saved" varchar,
  	"reviewed" boolean,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "members" ADD COLUMN "card_code" varchar;
  ALTER TABLE "member_texts_locales" ADD CONSTRAINT "member_texts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."member_texts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "member_texts_locales_locale_parent_id_unique" ON "member_texts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "member_texts_locales_parent_id_idx" ON "member_texts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "members_card_code_idx" ON "members" USING btree ("card_code");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "member_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "member_texts_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "member_texts" CASCADE;
  DROP TABLE "member_texts_locales" CASCADE;
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE text;
  DROP TYPE "public"."enum_log_entries_action";
  CREATE TYPE "public"."enum_log_entries_action" AS ENUM('created', 'changed', 'deleted', 'member-deactivated', 'member-reactivated', 'payment-confirmed', 'payment-reversed', 'exported', 'invited', 'user-changed', 'blocked', 'unblocked', 'password-reset', 'password-set', 'email-changed', 'recovery-codes-made', 'recovery-code-used', 'levels-changed', 'photo-saved', 'photo-deleted', 'identity-saved', 'identity-opened', 'identity-checked', 'reference-linked', 'reference-asked-again', 'reference-confirmed', 'reference-other', 'reference-taken', 'reference-returned', 'application-checked', 'application-unchecked', 'application-matched', 'application-asked', 'application-completed', 'application-approved', 'application-rejected', 'identity-deleted');
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE "public"."enum_log_entries_action" USING "action"::"public"."enum_log_entries_action";
  DROP INDEX "members_card_code_idx";
  ALTER TABLE "members" DROP COLUMN "card_code";`)
}
