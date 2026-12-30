import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_log_entries_action" AS ENUM('invited', 'password-reset', 'password-set', 'email-changed', 'recovery-codes-made', 'recovery-code-used');
  CREATE TABLE "log_entries" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"action" "enum_log_entries_action" NOT NULL,
  	"by_id" integer,
  	"about_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "sign_in_codes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"browser" varchar NOT NULL,
  	"code" varchar NOT NULL,
  	"attempts" numeric DEFAULT 0 NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"used_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "recovery_codes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"code" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "board_users" ADD COLUMN "password_set_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "log_entries_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "sign_in_codes_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "recovery_codes_id" integer;
  ALTER TABLE "log_entries" ADD CONSTRAINT "log_entries_by_id_board_users_id_fk" FOREIGN KEY ("by_id") REFERENCES "public"."board_users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "log_entries" ADD CONSTRAINT "log_entries_about_id_board_users_id_fk" FOREIGN KEY ("about_id") REFERENCES "public"."board_users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "sign_in_codes" ADD CONSTRAINT "sign_in_codes_user_id_board_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."board_users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "recovery_codes" ADD CONSTRAINT "recovery_codes_user_id_board_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."board_users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "log_entries_by_idx" ON "log_entries" USING btree ("by_id");
  CREATE INDEX "log_entries_about_idx" ON "log_entries" USING btree ("about_id");
  CREATE INDEX "log_entries_updated_at_idx" ON "log_entries" USING btree ("updated_at");
  CREATE INDEX "log_entries_created_at_idx" ON "log_entries" USING btree ("created_at");
  CREATE INDEX "sign_in_codes_user_idx" ON "sign_in_codes" USING btree ("user_id");
  CREATE UNIQUE INDEX "sign_in_codes_browser_idx" ON "sign_in_codes" USING btree ("browser");
  CREATE INDEX "sign_in_codes_updated_at_idx" ON "sign_in_codes" USING btree ("updated_at");
  CREATE INDEX "sign_in_codes_created_at_idx" ON "sign_in_codes" USING btree ("created_at");
  CREATE INDEX "recovery_codes_user_idx" ON "recovery_codes" USING btree ("user_id");
  CREATE UNIQUE INDEX "recovery_codes_code_idx" ON "recovery_codes" USING btree ("code");
  CREATE INDEX "recovery_codes_updated_at_idx" ON "recovery_codes" USING btree ("updated_at");
  CREATE INDEX "recovery_codes_created_at_idx" ON "recovery_codes" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_log_entries_fk" FOREIGN KEY ("log_entries_id") REFERENCES "public"."log_entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_sign_in_codes_fk" FOREIGN KEY ("sign_in_codes_id") REFERENCES "public"."sign_in_codes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_recovery_codes_fk" FOREIGN KEY ("recovery_codes_id") REFERENCES "public"."recovery_codes"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_log_entries_id_idx" ON "payload_locked_documents_rels" USING btree ("log_entries_id");
  CREATE INDEX "payload_locked_documents_rels_sign_in_codes_id_idx" ON "payload_locked_documents_rels" USING btree ("sign_in_codes_id");
  CREATE INDEX "payload_locked_documents_rels_recovery_codes_id_idx" ON "payload_locked_documents_rels" USING btree ("recovery_codes_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "log_entries" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sign_in_codes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "recovery_codes" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "log_entries" CASCADE;
  DROP TABLE "sign_in_codes" CASCADE;
  DROP TABLE "recovery_codes" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_log_entries_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_sign_in_codes_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_recovery_codes_fk";
  
  DROP INDEX "payload_locked_documents_rels_log_entries_id_idx";
  DROP INDEX "payload_locked_documents_rels_sign_in_codes_id_idx";
  DROP INDEX "payload_locked_documents_rels_recovery_codes_id_idx";
  ALTER TABLE "board_users" DROP COLUMN "password_set_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "log_entries_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "sign_in_codes_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "recovery_codes_id";
  DROP TYPE "public"."enum_log_entries_action";`)
}
