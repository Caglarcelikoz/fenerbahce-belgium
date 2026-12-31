import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_private_files_kind" AS ENUM('portrait', 'identity');
  CREATE TYPE "public"."enum_identity_records_kind" AS ENUM('belgian-number', 'tc-number');
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'photo-saved';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'photo-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'identity-saved';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'identity-opened';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'identity-checked';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'identity-deleted';
  CREATE TABLE "private_files" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"kind" "enum_private_files_kind" NOT NULL,
  	"member_id" integer NOT NULL,
  	"name" varchar NOT NULL,
  	"ready" boolean DEFAULT false NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "identity_records" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"member_id" integer NOT NULL,
  	"kind" "enum_identity_records_kind" NOT NULL,
  	"sealed" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "identity_rules" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"copy_days" numeric DEFAULT 30 NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "private_files_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "identity_records_id" integer;
  ALTER TABLE "private_files" ADD CONSTRAINT "private_files_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "identity_records" ADD CONSTRAINT "identity_records_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "private_files_member_idx" ON "private_files" USING btree ("member_id");
  CREATE UNIQUE INDEX "private_files_name_idx" ON "private_files" USING btree ("name");
  CREATE INDEX "private_files_updated_at_idx" ON "private_files" USING btree ("updated_at");
  CREATE INDEX "private_files_created_at_idx" ON "private_files" USING btree ("created_at");
  CREATE INDEX "identity_records_member_idx" ON "identity_records" USING btree ("member_id");
  CREATE INDEX "identity_records_updated_at_idx" ON "identity_records" USING btree ("updated_at");
  CREATE INDEX "identity_records_created_at_idx" ON "identity_records" USING btree ("created_at");
  CREATE UNIQUE INDEX "member_kind_idx" ON "identity_records" USING btree ("member_id","kind");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_private_files_fk" FOREIGN KEY ("private_files_id") REFERENCES "public"."private_files"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_identity_records_fk" FOREIGN KEY ("identity_records_id") REFERENCES "public"."identity_records"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_private_files_id_idx" ON "payload_locked_documents_rels" USING btree ("private_files_id");
  CREATE INDEX "payload_locked_documents_rels_identity_records_id_idx" ON "payload_locked_documents_rels" USING btree ("identity_records_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "private_files" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "identity_records" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "identity_rules" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "private_files" CASCADE;
  DROP TABLE "identity_records" CASCADE;
  DROP TABLE "identity_rules" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_private_files_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_identity_records_fk";
  
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE text;
  DROP TYPE "public"."enum_log_entries_action";
  CREATE TYPE "public"."enum_log_entries_action" AS ENUM('created', 'changed', 'deleted', 'member-deactivated', 'member-reactivated', 'payment-confirmed', 'payment-reversed', 'exported', 'invited', 'user-changed', 'blocked', 'unblocked', 'password-reset', 'password-set', 'email-changed', 'recovery-codes-made', 'recovery-code-used', 'levels-changed');
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE "public"."enum_log_entries_action" USING "action"::"public"."enum_log_entries_action";
  DROP INDEX "payload_locked_documents_rels_private_files_id_idx";
  DROP INDEX "payload_locked_documents_rels_identity_records_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "private_files_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "identity_records_id";
  DROP TYPE "public"."enum_private_files_kind";
  DROP TYPE "public"."enum_identity_records_kind";`)
}
