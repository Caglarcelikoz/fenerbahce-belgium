import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'account-link-made' BEFORE 'waiting-confirmed';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'account-link-withdrawn' BEFORE 'waiting-confirmed';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'account-opened' BEFORE 'waiting-confirmed';
  CREATE TABLE "activation_links" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"member_id" integer NOT NULL,
  	"nonce" varchar NOT NULL,
  	"link" varchar NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"sent_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "members" ADD COLUMN "privacy_accepted_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "activation_links_id" integer;
  ALTER TABLE "member_texts_locales" ADD COLUMN "ac_title" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "ac_step" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "ac_email_text" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "ac_code_text" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "ac_confirm" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "ac_other" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "ac_data_text" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "ac_open" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "ac_expired" varchar;
  ALTER TABLE "messages_locales" ADD COLUMN "activation_code_subject" varchar;
  ALTER TABLE "messages_locales" ADD COLUMN "activation_code_text" varchar;
  ALTER TABLE "activation_links" ADD CONSTRAINT "activation_links_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "activation_links_member_idx" ON "activation_links" USING btree ("member_id");
  CREATE UNIQUE INDEX "activation_links_link_idx" ON "activation_links" USING btree ("link");
  CREATE INDEX "activation_links_updated_at_idx" ON "activation_links" USING btree ("updated_at");
  CREATE INDEX "activation_links_created_at_idx" ON "activation_links" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_activation_links_fk" FOREIGN KEY ("activation_links_id") REFERENCES "public"."activation_links"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_activation_links_id_idx" ON "payload_locked_documents_rels" USING btree ("activation_links_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "activation_links" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "activation_links" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_activation_links_fk";
  
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE text;
  DROP TYPE "public"."enum_log_entries_action";
  CREATE TYPE "public"."enum_log_entries_action" AS ENUM('created', 'changed', 'deleted', 'member-deactivated', 'member-reactivated', 'payment-confirmed', 'payment-reversed', 'exported', 'invited', 'user-changed', 'blocked', 'unblocked', 'password-reset', 'password-set', 'email-changed', 'recovery-codes-made', 'recovery-code-used', 'levels-changed', 'photo-saved', 'photo-deleted', 'identity-saved', 'identity-opened', 'identity-checked', 'reference-linked', 'reference-asked-again', 'reference-confirmed', 'reference-other', 'reference-taken', 'reference-returned', 'application-checked', 'application-unchecked', 'application-matched', 'application-asked', 'application-completed', 'application-approved', 'application-rejected', 'card-renewed', 'changed-own', 'members-imported', 'waiting-confirmed', 'waiting-skipped', 'waiting-returned', 'identity-deleted');
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE "public"."enum_log_entries_action" USING "action"::"public"."enum_log_entries_action";
  DROP INDEX "payload_locked_documents_rels_activation_links_id_idx";
  ALTER TABLE "members" DROP COLUMN "privacy_accepted_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "activation_links_id";
  ALTER TABLE "member_texts_locales" DROP COLUMN "ac_title";
  ALTER TABLE "member_texts_locales" DROP COLUMN "ac_step";
  ALTER TABLE "member_texts_locales" DROP COLUMN "ac_email_text";
  ALTER TABLE "member_texts_locales" DROP COLUMN "ac_code_text";
  ALTER TABLE "member_texts_locales" DROP COLUMN "ac_confirm";
  ALTER TABLE "member_texts_locales" DROP COLUMN "ac_other";
  ALTER TABLE "member_texts_locales" DROP COLUMN "ac_data_text";
  ALTER TABLE "member_texts_locales" DROP COLUMN "ac_open";
  ALTER TABLE "member_texts_locales" DROP COLUMN "ac_expired";
  ALTER TABLE "messages_locales" DROP COLUMN "activation_code_subject";
  ALTER TABLE "messages_locales" DROP COLUMN "activation_code_text";`)
}
