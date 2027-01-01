import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "members" ADD COLUMN "postal_code" varchar;
  ALTER TABLE "applications" ADD COLUMN "postal_code" varchar;
  ALTER TABLE "application_texts_locales" ADD COLUMN "jo_postal_code" varchar;
  ALTER TABLE "application_texts_locales" ADD COLUMN "jo_bad_postal_code" varchar;
  ALTER TABLE "application_texts_locales" DROP COLUMN "jo_address_hint";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "application_texts_locales" ADD COLUMN "jo_address_hint" varchar;
  ALTER TABLE "members" DROP COLUMN "postal_code";
  ALTER TABLE "applications" DROP COLUMN "postal_code";
  ALTER TABLE "application_texts_locales" DROP COLUMN "jo_postal_code";
  ALTER TABLE "application_texts_locales" DROP COLUMN "jo_bad_postal_code";`)
}
