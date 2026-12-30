import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_board_users_role" AS ENUM('administrator', 'board-member', 'content-editor');
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'created' BEFORE 'invited';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'changed' BEFORE 'invited';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'deleted' BEFORE 'invited';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'user-changed' BEFORE 'password-reset';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'blocked' BEFORE 'password-reset';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'unblocked' BEFORE 'password-reset';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'levels-changed';
  CREATE TABLE "role_levels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"levels" jsonb,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "board_users" ADD COLUMN "role" "enum_board_users_role" DEFAULT 'administrator' NOT NULL; -- until now everyone could do everything
  ALTER TABLE "board_users" ALTER COLUMN "role" DROP DEFAULT;
  ALTER TABLE "board_users" ADD COLUMN "member_id" integer;
  ALTER TABLE "board_users" ADD COLUMN "blocked_at" timestamp(3) with time zone;
  ALTER TABLE "log_entries" ADD COLUMN "collection" varchar;
  ALTER TABLE "log_entries" ADD COLUMN "record" varchar;
  ALTER TABLE "log_entries" ADD COLUMN "details" varchar;
  ALTER TABLE "board_users" ADD CONSTRAINT "board_users_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "board_users_member_idx" ON "board_users" USING btree ("member_id");
  CREATE INDEX "log_entries_action_idx" ON "log_entries" USING btree ("action");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "role_levels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "role_levels" CASCADE;
  ALTER TABLE "board_users" DROP CONSTRAINT "board_users_member_id_members_id_fk";
  
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE text;
  DROP TYPE "public"."enum_log_entries_action";
  CREATE TYPE "public"."enum_log_entries_action" AS ENUM('invited', 'password-reset', 'password-set', 'email-changed', 'recovery-codes-made', 'recovery-code-used');
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE "public"."enum_log_entries_action" USING "action"::"public"."enum_log_entries_action";
  DROP INDEX "board_users_member_idx";
  DROP INDEX "log_entries_action_idx";
  ALTER TABLE "board_users" DROP COLUMN "role";
  ALTER TABLE "board_users" DROP COLUMN "member_id";
  ALTER TABLE "board_users" DROP COLUMN "blocked_at";
  ALTER TABLE "log_entries" DROP COLUMN "collection";
  ALTER TABLE "log_entries" DROP COLUMN "record";
  ALTER TABLE "log_entries" DROP COLUMN "details";
  DROP TYPE "public"."enum_board_users_role";`)
}
