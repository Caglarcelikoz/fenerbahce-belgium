import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_application_references_state" AS ENUM('open', 'asked', 'confirmed', 'denied', 'asked-other');
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'reference-linked' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'reference-asked-again' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'reference-confirmed' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'reference-other' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'reference-taken' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'reference-returned' BEFORE 'identity-deleted';
  CREATE TABLE "application_references" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"application_id" integer NOT NULL,
  	"position" numeric NOT NULL,
  	"name" varchar NOT NULL,
  	"email" varchar,
  	"phone" varchar,
  	"member_id" integer,
  	"state" "enum_application_references_state" DEFAULT 'open' NOT NULL,
  	"linked_by_id" integer,
  	"confirmed_by_id" integer,
  	"taken_over_by_id" integer,
  	"answered_at" timestamp(3) with time zone,
  	"before" jsonb,
  	"link" varchar,
  	"link_expires_at" timestamp(3) with time zone,
  	"replaced_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  INSERT INTO "application_references" ("application_id", "position", "name", "email", "phone") SELECT "_parent_id", "_order", "name", "email", "phone" FROM "applications_references";
  ALTER TABLE "applications_references" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "applications_references" CASCADE;
  ALTER TABLE "applications" ADD COLUMN "member_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "application_references_id" integer;
  ALTER TABLE "application_texts_locales" ADD COLUMN "rf_title" varchar;
  ALTER TABLE "application_texts_locales" ADD COLUMN "rf_text" varchar;
  ALTER TABLE "application_texts_locales" ADD COLUMN "rf_yes" varchar;
  ALTER TABLE "application_texts_locales" ADD COLUMN "rf_no" varchar;
  ALTER TABLE "application_texts_locales" ADD COLUMN "rf_thanks" varchar;
  ALTER TABLE "application_texts_locales" ADD COLUMN "rf_expired" varchar;
  ALTER TABLE "application_texts_locales" ADD COLUMN "rf_other_title" varchar;
  ALTER TABLE "application_texts_locales" ADD COLUMN "rf_other_text" varchar;
  ALTER TABLE "application_texts_locales" ADD COLUMN "rf_send" varchar;
  ALTER TABLE "application_references" ADD CONSTRAINT "application_references_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "application_references" ADD CONSTRAINT "application_references_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "application_references" ADD CONSTRAINT "application_references_linked_by_id_board_users_id_fk" FOREIGN KEY ("linked_by_id") REFERENCES "public"."board_users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "application_references" ADD CONSTRAINT "application_references_confirmed_by_id_board_users_id_fk" FOREIGN KEY ("confirmed_by_id") REFERENCES "public"."board_users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "application_references" ADD CONSTRAINT "application_references_taken_over_by_id_board_users_id_fk" FOREIGN KEY ("taken_over_by_id") REFERENCES "public"."board_users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "application_references_application_idx" ON "application_references" USING btree ("application_id");
  CREATE INDEX "application_references_member_idx" ON "application_references" USING btree ("member_id");
  CREATE INDEX "application_references_linked_by_idx" ON "application_references" USING btree ("linked_by_id");
  CREATE INDEX "application_references_confirmed_by_idx" ON "application_references" USING btree ("confirmed_by_id");
  CREATE INDEX "application_references_taken_over_by_idx" ON "application_references" USING btree ("taken_over_by_id");
  CREATE UNIQUE INDEX "application_references_link_idx" ON "application_references" USING btree ("link");
  CREATE INDEX "application_references_updated_at_idx" ON "application_references" USING btree ("updated_at");
  CREATE INDEX "application_references_created_at_idx" ON "application_references" USING btree ("created_at");
  ALTER TABLE "applications" ADD CONSTRAINT "applications_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_application_references_fk" FOREIGN KEY ("application_references_id") REFERENCES "public"."application_references"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "applications_member_idx" ON "applications" USING btree ("member_id");
  CREATE INDEX "payload_locked_documents_rels_application_references_id_idx" ON "payload_locked_documents_rels" USING btree ("application_references_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "applications_references" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"email" varchar,
  	"phone" varchar
  );
  
  ALTER TABLE "application_references" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "application_references" CASCADE;
  ALTER TABLE "applications" DROP CONSTRAINT "applications_member_id_members_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_application_references_fk";
  
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE text;
  DROP TYPE "public"."enum_log_entries_action";
  CREATE TYPE "public"."enum_log_entries_action" AS ENUM('created', 'changed', 'deleted', 'member-deactivated', 'member-reactivated', 'payment-confirmed', 'payment-reversed', 'exported', 'invited', 'user-changed', 'blocked', 'unblocked', 'password-reset', 'password-set', 'email-changed', 'recovery-codes-made', 'recovery-code-used', 'levels-changed', 'photo-saved', 'photo-deleted', 'identity-saved', 'identity-opened', 'identity-checked', 'identity-deleted');
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE "public"."enum_log_entries_action" USING "action"::"public"."enum_log_entries_action";
  DROP INDEX "applications_member_idx";
  DROP INDEX "payload_locked_documents_rels_application_references_id_idx";
  ALTER TABLE "applications_references" ADD CONSTRAINT "applications_references_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "applications_references_order_idx" ON "applications_references" USING btree ("_order");
  CREATE INDEX "applications_references_parent_id_idx" ON "applications_references" USING btree ("_parent_id");
  ALTER TABLE "applications" DROP COLUMN "member_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "application_references_id";
  ALTER TABLE "application_texts_locales" DROP COLUMN "rf_title";
  ALTER TABLE "application_texts_locales" DROP COLUMN "rf_text";
  ALTER TABLE "application_texts_locales" DROP COLUMN "rf_yes";
  ALTER TABLE "application_texts_locales" DROP COLUMN "rf_no";
  ALTER TABLE "application_texts_locales" DROP COLUMN "rf_thanks";
  ALTER TABLE "application_texts_locales" DROP COLUMN "rf_expired";
  ALTER TABLE "application_texts_locales" DROP COLUMN "rf_other_title";
  ALTER TABLE "application_texts_locales" DROP COLUMN "rf_other_text";
  ALTER TABLE "application_texts_locales" DROP COLUMN "rf_send";
  DROP TYPE "public"."enum_application_references_state";`)
}
