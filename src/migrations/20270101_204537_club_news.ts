import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_club_news_origin" AS ENUM('hand', 'source');
  CREATE TABLE "club_news" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"link" varchar NOT NULL,
  	"published_on" timestamp(3) with time zone NOT NULL,
  	"featured" boolean DEFAULT false,
  	"visible" boolean DEFAULT true,
  	"origin" "enum_club_news_origin" DEFAULT 'hand' NOT NULL,
  	"guid" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "club_news_source" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"active" boolean DEFAULT true,
  	"checked_at" timestamp(3) with time zone,
  	"succeeded_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "club_news_id" integer;
  ALTER TABLE "content_texts_locales" ADD COLUMN "cl_title" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "cl_note" varchar;
  CREATE INDEX "club_news_published_on_idx" ON "club_news" USING btree ("published_on");
  CREATE UNIQUE INDEX "club_news_guid_idx" ON "club_news" USING btree ("guid");
  CREATE INDEX "club_news_updated_at_idx" ON "club_news" USING btree ("updated_at");
  CREATE INDEX "club_news_created_at_idx" ON "club_news" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_club_news_fk" FOREIGN KEY ("club_news_id") REFERENCES "public"."club_news"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_club_news_id_idx" ON "payload_locked_documents_rels" USING btree ("club_news_id");
  INSERT INTO "club_news_source" ("active", "updated_at", "created_at") VALUES (true, now(), now());`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "club_news" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "club_news_source" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "club_news" CASCADE;
  DROP TABLE "club_news_source" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_club_news_fk";
  
  DROP INDEX "payload_locked_documents_rels_club_news_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "club_news_id";
  ALTER TABLE "content_texts_locales" DROP COLUMN "cl_title";
  ALTER TABLE "content_texts_locales" DROP COLUMN "cl_note";
  DROP TYPE "public"."enum_club_news_origin";`)
}
