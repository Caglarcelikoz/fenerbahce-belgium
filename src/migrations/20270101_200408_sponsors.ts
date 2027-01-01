import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_sponsor_contributions_state" AS ENUM('pledged', 'paid', 'cancelled');
  CREATE TABLE "sponsors" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"logo_id" integer,
  	"city" varchar,
  	"link" varchar,
  	"position" numeric DEFAULT 10 NOT NULL,
  	"visible" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "sponsors_locales" (
  	"sector" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "benefits" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"sponsor_id" integer NOT NULL,
  	"position" numeric DEFAULT 10 NOT NULL,
  	"visible" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "benefits_locales" (
  	"big" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "sponsor_contributions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"sponsor_id" integer NOT NULL,
  	"year" numeric NOT NULL,
  	"amount" numeric NOT NULL,
  	"state" "enum_sponsor_contributions_state" DEFAULT 'pledged' NOT NULL,
  	"paid_on" timestamp(3) with time zone,
  	"agreed" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "sponsors_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "benefits_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "sponsor_contributions_id" integer;
  ALTER TABLE "content_texts_locales" ADD COLUMN "bn_title" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "bn_text" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "bn_empty" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "sp_title" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "sp_join" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "sp_pause" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "sp_play" varchar;
  ALTER TABLE "sponsors" ADD CONSTRAINT "sponsors_logo_id_photos_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "sponsors_locales" ADD CONSTRAINT "sponsors_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "benefits" ADD CONSTRAINT "benefits_sponsor_id_sponsors_id_fk" FOREIGN KEY ("sponsor_id") REFERENCES "public"."sponsors"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "benefits_locales" ADD CONSTRAINT "benefits_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."benefits"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsor_contributions" ADD CONSTRAINT "sponsor_contributions_sponsor_id_sponsors_id_fk" FOREIGN KEY ("sponsor_id") REFERENCES "public"."sponsors"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "sponsors_logo_idx" ON "sponsors" USING btree ("logo_id");
  CREATE INDEX "sponsors_position_idx" ON "sponsors" USING btree ("position");
  CREATE INDEX "sponsors_updated_at_idx" ON "sponsors" USING btree ("updated_at");
  CREATE INDEX "sponsors_created_at_idx" ON "sponsors" USING btree ("created_at");
  CREATE UNIQUE INDEX "sponsors_locales_locale_parent_id_unique" ON "sponsors_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "sponsors_locales_parent_id_idx" ON "sponsors_locales" USING btree ("_parent_id");
  CREATE INDEX "benefits_sponsor_idx" ON "benefits" USING btree ("sponsor_id");
  CREATE INDEX "benefits_position_idx" ON "benefits" USING btree ("position");
  CREATE INDEX "benefits_updated_at_idx" ON "benefits" USING btree ("updated_at");
  CREATE INDEX "benefits_created_at_idx" ON "benefits" USING btree ("created_at");
  CREATE UNIQUE INDEX "benefits_locales_locale_parent_id_unique" ON "benefits_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "benefits_locales_parent_id_idx" ON "benefits_locales" USING btree ("_parent_id");
  CREATE INDEX "sponsor_contributions_sponsor_idx" ON "sponsor_contributions" USING btree ("sponsor_id");
  CREATE INDEX "sponsor_contributions_year_idx" ON "sponsor_contributions" USING btree ("year");
  CREATE INDEX "sponsor_contributions_updated_at_idx" ON "sponsor_contributions" USING btree ("updated_at");
  CREATE INDEX "sponsor_contributions_created_at_idx" ON "sponsor_contributions" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_sponsors_fk" FOREIGN KEY ("sponsors_id") REFERENCES "public"."sponsors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_benefits_fk" FOREIGN KEY ("benefits_id") REFERENCES "public"."benefits"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_sponsor_contributions_fk" FOREIGN KEY ("sponsor_contributions_id") REFERENCES "public"."sponsor_contributions"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_sponsors_id_idx" ON "payload_locked_documents_rels" USING btree ("sponsors_id");
  CREATE INDEX "payload_locked_documents_rels_benefits_id_idx" ON "payload_locked_documents_rels" USING btree ("benefits_id");
  CREATE INDEX "payload_locked_documents_rels_sponsor_contributions_id_idx" ON "payload_locked_documents_rels" USING btree ("sponsor_contributions_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "sponsors" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsors_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "benefits" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "benefits_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsor_contributions" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "sponsors" CASCADE;
  DROP TABLE "sponsors_locales" CASCADE;
  DROP TABLE "benefits" CASCADE;
  DROP TABLE "benefits_locales" CASCADE;
  DROP TABLE "sponsor_contributions" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_sponsors_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_benefits_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_sponsor_contributions_fk";
  
  DROP INDEX "payload_locked_documents_rels_sponsors_id_idx";
  DROP INDEX "payload_locked_documents_rels_benefits_id_idx";
  DROP INDEX "payload_locked_documents_rels_sponsor_contributions_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "sponsors_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "benefits_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "sponsor_contributions_id";
  ALTER TABLE "content_texts_locales" DROP COLUMN "bn_title";
  ALTER TABLE "content_texts_locales" DROP COLUMN "bn_text";
  ALTER TABLE "content_texts_locales" DROP COLUMN "bn_empty";
  ALTER TABLE "content_texts_locales" DROP COLUMN "sp_title";
  ALTER TABLE "content_texts_locales" DROP COLUMN "sp_join";
  ALTER TABLE "content_texts_locales" DROP COLUMN "sp_pause";
  ALTER TABLE "content_texts_locales" DROP COLUMN "sp_play";
  DROP TYPE "public"."enum_sponsor_contributions_state";`)
}
