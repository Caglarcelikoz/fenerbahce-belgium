import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_match_sources_source" ADD VALUE 'euroleague';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "match_sources" ALTER COLUMN "source" SET DATA TYPE text;
  DROP TYPE "public"."enum_match_sources_source";
  CREATE TYPE "public"."enum_match_sources_source" AS ENUM('espn');
  ALTER TABLE "match_sources" ALTER COLUMN "source" SET DATA TYPE "public"."enum_match_sources_source" USING "source"::"public"."enum_match_sources_source";`)
}
