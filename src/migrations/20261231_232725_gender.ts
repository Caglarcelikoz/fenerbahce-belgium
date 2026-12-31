import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "members" ALTER COLUMN "gender" SET DATA TYPE text;
  DROP TYPE "public"."enum_members_gender";
  CREATE TYPE "public"."enum_members_gender" AS ENUM('female', 'male');
  ALTER TABLE "members" ALTER COLUMN "gender" SET DATA TYPE "public"."enum_members_gender" USING "gender"::"public"."enum_members_gender";
  ALTER TABLE "applications" ALTER COLUMN "gender" SET DATA TYPE text;
  DROP TYPE "public"."enum_applications_gender";
  CREATE TYPE "public"."enum_applications_gender" AS ENUM('female', 'male');
  ALTER TABLE "applications" ALTER COLUMN "gender" SET DATA TYPE "public"."enum_applications_gender" USING "gender"::"public"."enum_applications_gender";
  ALTER TABLE "applications" ALTER COLUMN "gender" SET NOT NULL;
  ALTER TABLE "application_texts_locales" DROP COLUMN "jo_no_gender";
  ALTER TABLE "application_texts_locales" DROP COLUMN "jo_other";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_members_gender" ADD VALUE 'other';
  ALTER TYPE "public"."enum_applications_gender" ADD VALUE 'other';
  ALTER TABLE "applications" ALTER COLUMN "gender" DROP NOT NULL;
  ALTER TABLE "application_texts_locales" ADD COLUMN "jo_no_gender" varchar;
  ALTER TABLE "application_texts_locales" ADD COLUMN "jo_other" varchar;`)
}
