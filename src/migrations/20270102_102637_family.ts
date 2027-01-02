import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_family_links_kind" AS ENUM('adult', 'child');
  CREATE TYPE "public"."enum_family_links_state" AS ENUM('asked', 'linked', 'declined', 'missed');
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'family-linked' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'family-unlinked' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'family-joined' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'family-left' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'changed-by-parent' BEFORE 'identity-deleted';
  CREATE TABLE "family_links" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"member_id" integer NOT NULL,
  	"relative_id" integer,
  	"kind" "enum_family_links_kind" NOT NULL,
  	"state" "enum_family_links_state" NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "event_registrations" ADD COLUMN "registered_by_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "family_links_id" integer;
  ALTER TABLE "event_texts_locales" ADD COLUMN "ev_guests" varchar;
  ALTER TABLE "event_texts_locales" ADD COLUMN "ev_family" varchar;
  ALTER TABLE "event_texts_locales" ADD COLUMN "ev_family_text" varchar;
  ALTER TABLE "event_texts_locales" ADD COLUMN "ev_family_add" varchar;
  ALTER TABLE "event_texts_locales" ADD COLUMN "ev_family_pick" varchar;
  ALTER TABLE "event_texts_locales" ADD COLUMN "ev_inactive" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_title" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_empty" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_asks" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_asks_text" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_yes" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_no" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_open" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_child" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_card" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_pay" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_leave" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_leave_text" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_leave_sure" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_add" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_add_text" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_number" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_surname" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_send" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_sent" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_too_many" varchar;
  ALTER TABLE "member_texts_locales" ADD COLUMN "fa_contact" varchar;
  ALTER TABLE "messages_locales" ADD COLUMN "family_invitation_subject" varchar;
  ALTER TABLE "messages_locales" ADD COLUMN "family_invitation_text" varchar;
  ALTER TABLE "family_links" ADD CONSTRAINT "family_links_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "family_links" ADD CONSTRAINT "family_links_relative_id_members_id_fk" FOREIGN KEY ("relative_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "family_links_member_idx" ON "family_links" USING btree ("member_id");
  CREATE INDEX "family_links_relative_idx" ON "family_links" USING btree ("relative_id");
  CREATE INDEX "family_links_state_idx" ON "family_links" USING btree ("state");
  CREATE INDEX "family_links_updated_at_idx" ON "family_links" USING btree ("updated_at");
  CREATE INDEX "family_links_created_at_idx" ON "family_links" USING btree ("created_at");
  ALTER TABLE "event_registrations" ADD CONSTRAINT "event_registrations_registered_by_id_members_id_fk" FOREIGN KEY ("registered_by_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_family_links_fk" FOREIGN KEY ("family_links_id") REFERENCES "public"."family_links"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "event_registrations_registered_by_idx" ON "event_registrations" USING btree ("registered_by_id");
  CREATE INDEX "payload_locked_documents_rels_family_links_id_idx" ON "payload_locked_documents_rels" USING btree ("family_links_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "family_links" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "family_links" CASCADE;
  ALTER TABLE "event_registrations" DROP CONSTRAINT "event_registrations_registered_by_id_members_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_family_links_fk";
  
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE text;
  DROP TYPE "public"."enum_log_entries_action";
  CREATE TYPE "public"."enum_log_entries_action" AS ENUM('created', 'changed', 'deleted', 'member-deactivated', 'member-reactivated', 'payment-confirmed', 'payment-reversed', 'exported', 'invited', 'user-changed', 'blocked', 'unblocked', 'password-reset', 'password-set', 'email-changed', 'recovery-codes-made', 'recovery-code-used', 'levels-changed', 'photo-saved', 'photo-deleted', 'identity-saved', 'identity-opened', 'identity-checked', 'reference-linked', 'reference-asked-again', 'reference-confirmed', 'reference-other', 'reference-taken', 'reference-returned', 'application-checked', 'application-unchecked', 'application-matched', 'application-asked', 'application-completed', 'application-approved', 'application-rejected', 'card-renewed', 'changed-own', 'members-imported', 'account-link-made', 'account-link-withdrawn', 'account-opened', 'waiting-confirmed', 'waiting-skipped', 'waiting-returned', 'place-given', 'registration-cancelled', 'event-paid', 'event-unpaid', 'identity-deleted');
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE "public"."enum_log_entries_action" USING "action"::"public"."enum_log_entries_action";
  DROP INDEX "event_registrations_registered_by_idx";
  DROP INDEX "payload_locked_documents_rels_family_links_id_idx";
  ALTER TABLE "event_registrations" DROP COLUMN "registered_by_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "family_links_id";
  ALTER TABLE "event_texts_locales" DROP COLUMN "ev_guests";
  ALTER TABLE "event_texts_locales" DROP COLUMN "ev_family";
  ALTER TABLE "event_texts_locales" DROP COLUMN "ev_family_text";
  ALTER TABLE "event_texts_locales" DROP COLUMN "ev_family_add";
  ALTER TABLE "event_texts_locales" DROP COLUMN "ev_family_pick";
  ALTER TABLE "event_texts_locales" DROP COLUMN "ev_inactive";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_title";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_empty";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_asks";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_asks_text";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_yes";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_no";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_open";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_child";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_card";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_pay";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_leave";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_leave_text";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_leave_sure";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_add";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_add_text";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_number";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_surname";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_send";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_sent";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_too_many";
  ALTER TABLE "member_texts_locales" DROP COLUMN "fa_contact";
  ALTER TABLE "messages_locales" DROP COLUMN "family_invitation_subject";
  ALTER TABLE "messages_locales" DROP COLUMN "family_invitation_text";
  DROP TYPE "public"."enum_family_links_kind";
  DROP TYPE "public"."enum_family_links_state";`)
}
