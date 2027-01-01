import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "renewal_rules" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"first_days" numeric DEFAULT 60 NOT NULL,
  	"second_days" numeric DEFAULT 30 NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_period" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_period_late" varchar;
  ALTER TABLE "site_texts_locales" ADD COLUMN "pay_period_first" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "renewal_rules" CASCADE;
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_period";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_period_late";
  ALTER TABLE "site_texts_locales" DROP COLUMN "pay_period_first";`)
}
