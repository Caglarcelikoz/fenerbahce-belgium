import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_waiting_members_state" AS ENUM('waiting', 'confirmed', 'skipped');
  ALTER TYPE "public"."enum_payments_method" ADD VALUE 'unknown';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'members-imported' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'waiting-confirmed' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'waiting-skipped' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'waiting-returned' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_identity_records_kind" ADD VALUE 'document-number';
  ALTER TYPE "public"."enum_identity_records_kind" ADD VALUE 'passolig-number';
  CREATE TABLE "waiting_members" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"member_number" numeric NOT NULL,
  	"first_name" varchar,
  	"last_name" varchar,
  	"state" "enum_waiting_members_state" DEFAULT 'waiting' NOT NULL,
  	"doubts" jsonb,
  	"details" jsonb,
  	"number_kinds" jsonb,
  	"sealed" varchar,
  	"reason" varchar,
  	"member_id" integer,
  	"decided_by_id" integer,
  	"decided_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payments" ADD COLUMN "day_unknown" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "waiting_members_id" integer;
  ALTER TABLE "waiting_members" ADD CONSTRAINT "waiting_members_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "waiting_members" ADD CONSTRAINT "waiting_members_decided_by_id_board_users_id_fk" FOREIGN KEY ("decided_by_id") REFERENCES "public"."board_users"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "waiting_members_member_number_idx" ON "waiting_members" USING btree ("member_number");
  CREATE INDEX "waiting_members_state_idx" ON "waiting_members" USING btree ("state");
  CREATE INDEX "waiting_members_member_idx" ON "waiting_members" USING btree ("member_id");
  CREATE INDEX "waiting_members_decided_by_idx" ON "waiting_members" USING btree ("decided_by_id");
  CREATE INDEX "waiting_members_updated_at_idx" ON "waiting_members" USING btree ("updated_at");
  CREATE INDEX "waiting_members_created_at_idx" ON "waiting_members" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_waiting_members_fk" FOREIGN KEY ("waiting_members_id") REFERENCES "public"."waiting_members"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_waiting_members_id_idx" ON "payload_locked_documents_rels" USING btree ("waiting_members_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "waiting_members" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "waiting_members" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_waiting_members_fk";
  
  ALTER TABLE "payments" ALTER COLUMN "method" SET DATA TYPE text;
  DROP TYPE "public"."enum_payments_method";
  CREATE TYPE "public"."enum_payments_method" AS ENUM('bank', 'cash');
  ALTER TABLE "payments" ALTER COLUMN "method" SET DATA TYPE "public"."enum_payments_method" USING "method"::"public"."enum_payments_method";
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE text;
  DROP TYPE "public"."enum_log_entries_action";
  CREATE TYPE "public"."enum_log_entries_action" AS ENUM('created', 'changed', 'deleted', 'member-deactivated', 'member-reactivated', 'payment-confirmed', 'payment-reversed', 'exported', 'invited', 'user-changed', 'blocked', 'unblocked', 'password-reset', 'password-set', 'email-changed', 'recovery-codes-made', 'recovery-code-used', 'levels-changed', 'photo-saved', 'photo-deleted', 'identity-saved', 'identity-opened', 'identity-checked', 'reference-linked', 'reference-asked-again', 'reference-confirmed', 'reference-other', 'reference-taken', 'reference-returned', 'application-checked', 'application-unchecked', 'application-matched', 'application-asked', 'application-completed', 'application-approved', 'application-rejected', 'card-renewed', 'changed-own', 'identity-deleted');
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE "public"."enum_log_entries_action" USING "action"::"public"."enum_log_entries_action";
  ALTER TABLE "identity_records" ALTER COLUMN "kind" SET DATA TYPE text;
  DROP TYPE "public"."enum_identity_records_kind";
  CREATE TYPE "public"."enum_identity_records_kind" AS ENUM('belgian-number', 'tc-number');
  ALTER TABLE "identity_records" ALTER COLUMN "kind" SET DATA TYPE "public"."enum_identity_records_kind" USING "kind"::"public"."enum_identity_records_kind";
  DROP INDEX "payload_locked_documents_rels_waiting_members_id_idx";
  ALTER TABLE "payments" DROP COLUMN "day_unknown";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "waiting_members_id";
  DROP TYPE "public"."enum_waiting_members_state";`)
}
