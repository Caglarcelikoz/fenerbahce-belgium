import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_matches_sport" AS ENUM('football', 'basketball', 'volleyball', 'other');
  CREATE TYPE "public"."enum_matches_state" AS ENUM('scheduled', 'played', 'postponed', 'cancelled');
  CREATE TYPE "public"."enum_match_sources_source" AS ENUM('espn');
  CREATE TABLE "matches" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"sport" "enum_matches_sport" NOT NULL,
  	"kickoff" timestamp(3) with time zone NOT NULL,
  	"time_known" boolean DEFAULT true NOT NULL,
  	"home" varchar NOT NULL,
  	"away" varchar NOT NULL,
  	"competition" varchar NOT NULL,
  	"venue" varchar,
  	"home_score" numeric,
  	"away_score" numeric,
  	"state" "enum_matches_state" DEFAULT 'scheduled' NOT NULL,
  	"corrected" jsonb,
  	"hidden" boolean DEFAULT false NOT NULL,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "match_sources" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"match_id" integer,
  	"source" "enum_match_sources_source" NOT NULL,
  	"external_id" varchar NOT NULL,
  	"data" jsonb NOT NULL,
  	"seen_at" timestamp(3) with time zone,
  	"missing" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "match_source" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"active" boolean DEFAULT true,
  	"checked_at" timestamp(3) with time zone,
  	"succeeded_at" timestamp(3) with time zone,
  	"standings" jsonb,
  	"standings_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "tasks" ADD COLUMN "area" varchar DEFAULT 'members' NOT NULL;
  ALTER TABLE "news" ADD COLUMN "match_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "matches_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "match_sources_id" integer;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_title" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_text" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_coming" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_more" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_results" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_empty" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_unknown" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_postponed" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_cancelled" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_sport" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_all" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_football" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_basketball" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_volleyball" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_other" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_table" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_team" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_played" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_difference" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_points" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_updated" varchar;
  ALTER TABLE "match_sources" ADD CONSTRAINT "match_sources_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "matches_kickoff_idx" ON "matches" USING btree ("kickoff");
  CREATE INDEX "matches_updated_at_idx" ON "matches" USING btree ("updated_at");
  CREATE INDEX "matches_created_at_idx" ON "matches" USING btree ("created_at");
  CREATE INDEX "match_sources_match_idx" ON "match_sources" USING btree ("match_id");
  CREATE INDEX "match_sources_updated_at_idx" ON "match_sources" USING btree ("updated_at");
  CREATE INDEX "match_sources_created_at_idx" ON "match_sources" USING btree ("created_at");
  CREATE UNIQUE INDEX "source_externalId_idx" ON "match_sources" USING btree ("source","external_id");
  ALTER TABLE "news" ADD CONSTRAINT "news_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_matches_fk" FOREIGN KEY ("matches_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_match_sources_fk" FOREIGN KEY ("match_sources_id") REFERENCES "public"."match_sources"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "news_match_idx" ON "news" USING btree ("match_id");
  CREATE INDEX "payload_locked_documents_rels_matches_id_idx" ON "payload_locked_documents_rels" USING btree ("matches_id");
  CREATE INDEX "payload_locked_documents_rels_match_sources_id_idx" ON "payload_locked_documents_rels" USING btree ("match_sources_id");
  INSERT INTO "match_source" ("active", "updated_at", "created_at") VALUES (true, now(), now());`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "matches" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "match_sources" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "match_source" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "matches" CASCADE;
  DROP TABLE "match_sources" CASCADE;
  DROP TABLE "match_source" CASCADE;
  ALTER TABLE "news" DROP CONSTRAINT "news_match_id_matches_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_matches_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_match_sources_fk";
  
  DROP INDEX "news_match_idx";
  DROP INDEX "payload_locked_documents_rels_matches_id_idx";
  DROP INDEX "payload_locked_documents_rels_match_sources_id_idx";
  ALTER TABLE "tasks" DROP COLUMN "area";
  ALTER TABLE "news" DROP COLUMN "match_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "matches_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "match_sources_id";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_title";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_text";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_coming";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_more";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_results";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_empty";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_unknown";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_postponed";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_cancelled";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_sport";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_all";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_football";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_basketball";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_volleyball";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_other";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_table";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_team";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_played";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_difference";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_points";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_updated";
  DROP TYPE "public"."enum_matches_sport";
  DROP TYPE "public"."enum_matches_state";
  DROP TYPE "public"."enum_match_sources_source";`)
}
