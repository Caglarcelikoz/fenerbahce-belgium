import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" ADD COLUMN "legal_form" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "visitors" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "register" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "co_title" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "co_text" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "co_address" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "co_email" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "co_follow" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "co_route" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "co_route_note" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "co_map" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "co_open" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "co_note" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ou_keep" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_title" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_text" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_choices" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_choices_text" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_yes" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_no" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_stop" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_list" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_name" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_why" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_long" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_asked" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_member" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_step" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_draft" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_card" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_choice" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_gate" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_tab" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_out" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ck_last" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" DROP COLUMN "legal_form";
  ALTER TABLE "site_settings" DROP COLUMN "visitors";
  ALTER TABLE "site_settings" DROP COLUMN "register";
  ALTER TABLE "content_texts_locales" DROP COLUMN "co_title";
  ALTER TABLE "content_texts_locales" DROP COLUMN "co_text";
  ALTER TABLE "content_texts_locales" DROP COLUMN "co_address";
  ALTER TABLE "content_texts_locales" DROP COLUMN "co_email";
  ALTER TABLE "content_texts_locales" DROP COLUMN "co_follow";
  ALTER TABLE "content_texts_locales" DROP COLUMN "co_route";
  ALTER TABLE "content_texts_locales" DROP COLUMN "co_route_note";
  ALTER TABLE "content_texts_locales" DROP COLUMN "co_map";
  ALTER TABLE "content_texts_locales" DROP COLUMN "co_open";
  ALTER TABLE "content_texts_locales" DROP COLUMN "co_note";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ou_keep";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_title";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_text";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_choices";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_choices_text";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_yes";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_no";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_stop";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_list";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_name";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_why";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_long";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_asked";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_member";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_step";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_draft";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_card";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_choice";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_gate";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_tab";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_out";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ck_last";`)
}
