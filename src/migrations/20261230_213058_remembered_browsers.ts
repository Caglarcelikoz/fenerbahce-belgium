import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "remembered_browsers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"browser" varchar NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "remembered_browsers_id" integer;
  ALTER TABLE "remembered_browsers" ADD CONSTRAINT "remembered_browsers_user_id_board_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."board_users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "remembered_browsers_user_idx" ON "remembered_browsers" USING btree ("user_id");
  CREATE UNIQUE INDEX "remembered_browsers_browser_idx" ON "remembered_browsers" USING btree ("browser");
  CREATE INDEX "remembered_browsers_updated_at_idx" ON "remembered_browsers" USING btree ("updated_at");
  CREATE INDEX "remembered_browsers_created_at_idx" ON "remembered_browsers" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_remembered_browsers_fk" FOREIGN KEY ("remembered_browsers_id") REFERENCES "public"."remembered_browsers"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_remembered_browsers_id_idx" ON "payload_locked_documents_rels" USING btree ("remembered_browsers_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "remembered_browsers" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "remembered_browsers" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_remembered_browsers_fk";
  
  DROP INDEX "payload_locked_documents_rels_remembered_browsers_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "remembered_browsers_id";`)
}
