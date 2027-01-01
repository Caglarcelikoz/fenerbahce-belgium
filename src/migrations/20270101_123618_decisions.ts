import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_applications_state" AS ENUM('open', 'approved', 'rejected');
  CREATE TYPE "public"."enum_applications_fee_type" AS ENUM('standard', 'women', 'youth', 'board', 'business', 'child');
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'application-checked' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'application-unchecked' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'application-matched' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'application-asked' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'application-completed' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'application-approved' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'application-rejected' BEFORE 'identity-deleted';
  CREATE TABLE "applications_approvals" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"by_id" integer,
  	"at" timestamp(3) with time zone NOT NULL
  );
  
  ALTER TABLE "applications" ADD COLUMN "state" "enum_applications_state" DEFAULT 'open' NOT NULL;
  ALTER TABLE "applications" ADD COLUMN "checks" jsonb;
  ALTER TABLE "applications" ADD COLUMN "same_as_id" integer;
  ALTER TABLE "applications" ADD COLUMN "is_new" boolean DEFAULT false;
  ALTER TABLE "applications" ADD COLUMN "missing" jsonb;
  ALTER TABLE "applications" ADD COLUMN "missing_link" varchar;
  ALTER TABLE "applications" ADD COLUMN "missing_until" timestamp(3) with time zone;
  ALTER TABLE "applications" ADD COLUMN "fee_type" "enum_applications_fee_type";
  ALTER TABLE "applications" ADD COLUMN "decided_by_id" integer;
  ALTER TABLE "applications" ADD COLUMN "decided_at" timestamp(3) with time zone;
  ALTER TABLE "applications" ADD COLUMN "rejection_reason" varchar;
  ALTER TABLE "application_form" ADD COLUMN "approvals" numeric DEFAULT 1 NOT NULL;
  ALTER TABLE "application_texts_locales" ADD COLUMN "mi_title" varchar;
  ALTER TABLE "application_texts_locales" ADD COLUMN "mi_text" varchar;
  ALTER TABLE "application_texts_locales" ADD COLUMN "mi_thanks" varchar;
  ALTER TABLE "applications_approvals" ADD CONSTRAINT "applications_approvals_by_id_board_users_id_fk" FOREIGN KEY ("by_id") REFERENCES "public"."board_users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "applications_approvals" ADD CONSTRAINT "applications_approvals_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "applications_approvals_order_idx" ON "applications_approvals" USING btree ("_order");
  CREATE INDEX "applications_approvals_parent_id_idx" ON "applications_approvals" USING btree ("_parent_id");
  CREATE INDEX "applications_approvals_by_idx" ON "applications_approvals" USING btree ("by_id");
  ALTER TABLE "applications" ADD CONSTRAINT "applications_same_as_id_members_id_fk" FOREIGN KEY ("same_as_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "applications" ADD CONSTRAINT "applications_decided_by_id_board_users_id_fk" FOREIGN KEY ("decided_by_id") REFERENCES "public"."board_users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "applications_state_idx" ON "applications" USING btree ("state");
  CREATE INDEX "applications_same_as_idx" ON "applications" USING btree ("same_as_id");
  CREATE UNIQUE INDEX "applications_missing_link_idx" ON "applications" USING btree ("missing_link");
  CREATE INDEX "applications_decided_by_idx" ON "applications" USING btree ("decided_by_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "applications_approvals" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "applications_approvals" CASCADE;
  ALTER TABLE "applications" DROP CONSTRAINT "applications_same_as_id_members_id_fk";
  
  ALTER TABLE "applications" DROP CONSTRAINT "applications_decided_by_id_board_users_id_fk";
  
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE text;
  DROP TYPE "public"."enum_log_entries_action";
  CREATE TYPE "public"."enum_log_entries_action" AS ENUM('created', 'changed', 'deleted', 'member-deactivated', 'member-reactivated', 'payment-confirmed', 'payment-reversed', 'exported', 'invited', 'user-changed', 'blocked', 'unblocked', 'password-reset', 'password-set', 'email-changed', 'recovery-codes-made', 'recovery-code-used', 'levels-changed', 'photo-saved', 'photo-deleted', 'identity-saved', 'identity-opened', 'identity-checked', 'reference-linked', 'reference-asked-again', 'reference-confirmed', 'reference-other', 'reference-taken', 'reference-returned', 'identity-deleted');
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE "public"."enum_log_entries_action" USING "action"::"public"."enum_log_entries_action";
  DROP INDEX "applications_state_idx";
  DROP INDEX "applications_same_as_idx";
  DROP INDEX "applications_missing_link_idx";
  DROP INDEX "applications_decided_by_idx";
  ALTER TABLE "applications" DROP COLUMN "state";
  ALTER TABLE "applications" DROP COLUMN "checks";
  ALTER TABLE "applications" DROP COLUMN "same_as_id";
  ALTER TABLE "applications" DROP COLUMN "is_new";
  ALTER TABLE "applications" DROP COLUMN "missing";
  ALTER TABLE "applications" DROP COLUMN "missing_link";
  ALTER TABLE "applications" DROP COLUMN "missing_until";
  ALTER TABLE "applications" DROP COLUMN "fee_type";
  ALTER TABLE "applications" DROP COLUMN "decided_by_id";
  ALTER TABLE "applications" DROP COLUMN "decided_at";
  ALTER TABLE "applications" DROP COLUMN "rejection_reason";
  ALTER TABLE "application_form" DROP COLUMN "approvals";
  ALTER TABLE "application_texts_locales" DROP COLUMN "mi_title";
  ALTER TABLE "application_texts_locales" DROP COLUMN "mi_text";
  ALTER TABLE "application_texts_locales" DROP COLUMN "mi_thanks";
  DROP TYPE "public"."enum_applications_state";
  DROP TYPE "public"."enum_applications_fee_type";`)
}
