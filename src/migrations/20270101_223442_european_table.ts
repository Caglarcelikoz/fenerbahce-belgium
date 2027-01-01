import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "content_texts_locales" ADD COLUMN "ma_standings" varchar;
  ALTER TABLE "content_texts_locales" ADD COLUMN "ma_whole_table" varchar;
  ALTER TABLE "match_source" ADD COLUMN "europe" jsonb;
  ALTER TABLE "match_source" ADD COLUMN "europe_at" timestamp(3) with time zone;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "content_texts_locales" DROP COLUMN "ma_standings";
  ALTER TABLE "content_texts_locales" DROP COLUMN "ma_whole_table";
  ALTER TABLE "match_source" DROP COLUMN "europe";
  ALTER TABLE "match_source" DROP COLUMN "europe_at";`)
}
