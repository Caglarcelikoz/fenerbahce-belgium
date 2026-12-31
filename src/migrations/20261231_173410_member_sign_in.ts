import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "member_codes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"member_id" integer,
  	"address" varchar NOT NULL,
  	"source" varchar NOT NULL,
  	"browser" varchar NOT NULL,
  	"code" varchar NOT NULL,
  	"link" varchar NOT NULL,
  	"new_email" varchar,
  	"attempts" numeric DEFAULT 0 NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"used_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "member_sessions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"member_id" integer NOT NULL,
  	"token" varchar NOT NULL,
  	"device" varchar,
  	"last_seen_at" timestamp(3) with time zone NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "member_codes_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "member_sessions_id" integer;
  ALTER TABLE "site_texts_locales" ADD COLUMN "in_title" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "in_text" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "in_email" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "in_send" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "in_code_title" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "in_code_text" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "in_code" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "in_button" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "in_no_mail" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "in_again" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "in_link_text" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "in_bad_email" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "in_too_many" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "in_wrong" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "in_expired" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "in_wait" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_hello" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_menu" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_overview" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_account" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_out" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_number" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_no_number" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_status" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_active" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_lapsed" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_awaiting" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_valid" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_pay" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_email" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_email_text" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_new_email" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_change" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_sent" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_confirm_title" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_confirm_text" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_confirm" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_confirmed" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_taken" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_devices" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_this_device" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_unknown_device" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_last_seen" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "me_out_all" varchar;
  ALTER TABLE "messages_locales" ADD COLUMN "email_confirm_subject" varchar;
  ALTER TABLE "messages_locales" ADD COLUMN "email_confirm_text" varchar;
  ALTER TABLE "messages_locales" ADD COLUMN "email_changed_subject" varchar;
  ALTER TABLE "messages_locales" ADD COLUMN "email_changed_text" varchar;
  ALTER TABLE "member_codes" ADD CONSTRAINT "member_codes_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "member_sessions" ADD CONSTRAINT "member_sessions_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "member_codes_member_idx" ON "member_codes" USING btree ("member_id");
  CREATE INDEX "member_codes_address_idx" ON "member_codes" USING btree ("address");
  CREATE INDEX "member_codes_source_idx" ON "member_codes" USING btree ("source");
  CREATE UNIQUE INDEX "member_codes_browser_idx" ON "member_codes" USING btree ("browser");
  CREATE UNIQUE INDEX "member_codes_link_idx" ON "member_codes" USING btree ("link");
  CREATE INDEX "member_codes_updated_at_idx" ON "member_codes" USING btree ("updated_at");
  CREATE INDEX "member_codes_created_at_idx" ON "member_codes" USING btree ("created_at");
  CREATE INDEX "member_sessions_member_idx" ON "member_sessions" USING btree ("member_id");
  CREATE UNIQUE INDEX "member_sessions_token_idx" ON "member_sessions" USING btree ("token");
  CREATE INDEX "member_sessions_updated_at_idx" ON "member_sessions" USING btree ("updated_at");
  CREATE INDEX "member_sessions_created_at_idx" ON "member_sessions" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_member_codes_fk" FOREIGN KEY ("member_codes_id") REFERENCES "public"."member_codes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_member_sessions_fk" FOREIGN KEY ("member_sessions_id") REFERENCES "public"."member_sessions"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_member_codes_id_idx" ON "payload_locked_documents_rels" USING btree ("member_codes_id");
  CREATE INDEX "payload_locked_documents_rels_member_sessions_id_idx" ON "payload_locked_documents_rels" USING btree ("member_sessions_id");
  -- One address, one open account (F7). Payload cannot describe such an index, so it is only here.
  CREATE UNIQUE INDEX "members_account_email_idx" ON "members" (lower("email")) WHERE "account_status" = 'active';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP INDEX "members_account_email_idx";
   ALTER TABLE "member_codes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "member_sessions" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "member_codes" CASCADE;
  DROP TABLE "member_sessions" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_member_codes_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_member_sessions_fk";
  
  DROP INDEX "payload_locked_documents_rels_member_codes_id_idx";
  DROP INDEX "payload_locked_documents_rels_member_sessions_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "member_codes_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "member_sessions_id";
  ALTER TABLE "site_texts_locales" DROP COLUMN "in_title";
  ALTER TABLE "site_texts_locales" DROP COLUMN "in_text";
  ALTER TABLE "site_texts_locales" DROP COLUMN "in_email";
  ALTER TABLE "site_texts_locales" DROP COLUMN "in_send";
  ALTER TABLE "site_texts_locales" DROP COLUMN "in_code_title";
  ALTER TABLE "site_texts_locales" DROP COLUMN "in_code_text";
  ALTER TABLE "site_texts_locales" DROP COLUMN "in_code";
  ALTER TABLE "site_texts_locales" DROP COLUMN "in_button";
  ALTER TABLE "site_texts_locales" DROP COLUMN "in_no_mail";
  ALTER TABLE "site_texts_locales" DROP COLUMN "in_again";
  ALTER TABLE "site_texts_locales" DROP COLUMN "in_link_text";
  ALTER TABLE "site_texts_locales" DROP COLUMN "in_bad_email";
  ALTER TABLE "site_texts_locales" DROP COLUMN "in_too_many";
  ALTER TABLE "site_texts_locales" DROP COLUMN "in_wrong";
  ALTER TABLE "site_texts_locales" DROP COLUMN "in_expired";
  ALTER TABLE "site_texts_locales" DROP COLUMN "in_wait";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_hello";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_menu";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_overview";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_account";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_out";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_number";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_no_number";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_status";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_active";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_lapsed";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_awaiting";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_valid";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_pay";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_email";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_email_text";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_new_email";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_change";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_sent";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_confirm_title";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_confirm_text";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_confirm";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_confirmed";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_taken";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_devices";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_this_device";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_unknown_device";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_last_seen";
  ALTER TABLE "site_texts_locales" DROP COLUMN "me_out_all";
  ALTER TABLE "messages_locales" DROP COLUMN "email_confirm_subject";
  ALTER TABLE "messages_locales" DROP COLUMN "email_confirm_text";
  ALTER TABLE "messages_locales" DROP COLUMN "email_changed_subject";
  ALTER TABLE "messages_locales" DROP COLUMN "email_changed_text";`)
}
