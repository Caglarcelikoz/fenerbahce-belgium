import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_members_gender" AS ENUM('female', 'male', 'other');
  CREATE TYPE "public"."enum_members_country" AS ENUM('BE', 'UM', 'VI', 'AF', 'AX', 'DE', 'US', 'AS', 'AD', 'AO', 'AI', 'AQ', 'AG', 'AR', 'AL', 'AW', 'AU', 'AT', 'AZ', 'BS', 'BH', 'BD', 'BB', 'EH', 'BY', 'BZ', 'BJ', 'BM', 'AE', 'GB', 'BO', 'BA', 'BW', 'BV', 'BR', 'IO', 'VG', 'BN', 'BG', 'BF', 'BI', 'BT', 'CV', 'KY', 'GI', 'DZ', 'CX', 'DJ', 'CC', 'CK', 'CI', 'CW', 'TD', 'CZ', 'CN', 'HK', 'MO', 'DK', 'DO', 'DM', 'EC', 'GQ', 'SV', 'ID', 'ER', 'AM', 'EE', 'SZ', 'ET', 'FK', 'FO', 'MA', 'FJ', 'PH', 'PS', 'FI', 'FR', 'GF', 'TF', 'PF', 'GA', 'GM', 'GH', 'GN', 'GW', 'GD', 'GL', 'GP', 'GU', 'GT', 'GG', 'GY', 'ZA', 'GS', 'KR', 'SS', 'GE', 'HT', 'HM', 'HR', 'IN', 'NL', 'HN', 'IQ', 'IR', 'IE', 'ES', 'IL', 'SE', 'CH', 'IT', 'IS', 'JM', 'JP', 'JE', 'KH', 'CM', 'CA', 'ME', 'BQ', 'QA', 'KZ', 'KE', 'CY', 'KG', 'KI', 'CO', 'KM', 'CG', 'CD', 'XK', 'CR', 'KW', 'KP', 'MK', 'MP', 'CU', 'LA', 'LS', 'LV', 'LR', 'LY', 'LI', 'LT', 'LB', 'LU', 'HU', 'MG', 'MW', 'MV', 'MY', 'ML', 'MT', 'IM', 'MH', 'MQ', 'MU', 'YT', 'MX', 'EG', 'FM', 'MN', 'MD', 'MC', 'MS', 'MR', 'MZ', 'MM', 'NA', 'NR', 'NP', 'NE', 'NG', 'NI', 'NU', 'NF', 'NO', 'CF', 'UZ', 'PK', 'PW', 'PA', 'PG', 'PY', 'PE', 'PN', 'PL', 'PT', 'PR', 'RE', 'RO', 'RW', 'RU', 'BL', 'SH', 'KN', 'LC', 'MF', 'PM', 'VC', 'WS', 'SM', 'ST', 'SN', 'SC', 'RS', 'SL', 'SG', 'SX', 'SK', 'SI', 'SB', 'SO', 'LK', 'SD', 'SR', 'SY', 'SA', 'SJ', 'CL', 'TJ', 'TZ', 'TH', 'TW', 'TL', 'TG', 'TK', 'TO', 'TT', 'TN', 'TC', 'TV', 'TR', 'TM', 'UG', 'UA', 'OM', 'UY', 'JO', 'VU', 'VA', 'VE', 'VN', 'WF', 'YE', 'NC', 'NZ', 'GR', 'ZM', 'ZW');
  CREATE TYPE "public"."enum_members_province" AS ENUM('BE10', 'BE21', 'BE22', 'BE23', 'BE24', 'BE25', 'BE31', 'BE32', 'BE33', 'BE34', 'BE35');
  CREATE TYPE "public"."enum_members_language" AS ENUM('tr', 'nl', 'fr', 'en');
  CREATE TYPE "public"."enum_members_fee_type" AS ENUM('standard', 'women', 'youth', 'board', 'business', 'child');
  CREATE TYPE "public"."enum_members_account_status" AS ENUM('none', 'code-issued', 'waiting', 'active');
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'member-deactivated' BEFORE 'invited';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'member-reactivated' BEFORE 'invited';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'exported' BEFORE 'invited';
  CREATE TABLE "membership_periods" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"member_id" integer NOT NULL,
  	"starts_on" timestamp(3) with time zone NOT NULL,
  	"ends_on" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "members" ADD COLUMN "birth_date" timestamp(3) with time zone;
  ALTER TABLE "members" ADD COLUMN "gender" "enum_members_gender";
  ALTER TABLE "members" ADD COLUMN "phone" varchar;
  ALTER TABLE "members" ADD COLUMN "email" varchar;
  ALTER TABLE "members" ADD COLUMN "country" "enum_members_country";
  ALTER TABLE "members" ADD COLUMN "province" "enum_members_province";
  ALTER TABLE "members" ADD COLUMN "city" varchar;
  ALTER TABLE "members" ADD COLUMN "address" varchar;
  ALTER TABLE "members" ADD COLUMN "language" "enum_members_language";
  ALTER TABLE "members" ADD COLUMN "occupation" varchar;
  ALTER TABLE "members" ADD COLUMN "fee_type" "enum_members_fee_type" DEFAULT 'standard' NOT NULL;
  ALTER TABLE "members" ADD COLUMN "congress_number" varchar;
  ALTER TABLE "members" ADD COLUMN "congress_member" boolean DEFAULT false;
  ALTER TABLE "members" ADD COLUMN "card_printed" boolean DEFAULT false;
  ALTER TABLE "members" ADD COLUMN "deactivation_reason" varchar;
  ALTER TABLE "members" ADD COLUMN "account_status" "enum_members_account_status" DEFAULT 'none' NOT NULL;
  ALTER TABLE "members" ADD COLUMN "account_activated_at" timestamp(3) with time zone;
  ALTER TABLE "members" ADD COLUMN "last_sign_in_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "membership_periods_id" integer;
  ALTER TABLE "membership_periods" ADD CONSTRAINT "membership_periods_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "membership_periods_member_idx" ON "membership_periods" USING btree ("member_id");
  CREATE INDEX "membership_periods_updated_at_idx" ON "membership_periods" USING btree ("updated_at");
  CREATE INDEX "membership_periods_created_at_idx" ON "membership_periods" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_membership_periods_fk" FOREIGN KEY ("membership_periods_id") REFERENCES "public"."membership_periods"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_membership_periods_id_idx" ON "payload_locked_documents_rels" USING btree ("membership_periods_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "membership_periods" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "membership_periods" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_membership_periods_fk";
  
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE text;
  DROP TYPE "public"."enum_log_entries_action";
  CREATE TYPE "public"."enum_log_entries_action" AS ENUM('created', 'changed', 'deleted', 'invited', 'user-changed', 'blocked', 'unblocked', 'password-reset', 'password-set', 'email-changed', 'recovery-codes-made', 'recovery-code-used', 'levels-changed');
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE "public"."enum_log_entries_action" USING "action"::"public"."enum_log_entries_action";
  DROP INDEX "payload_locked_documents_rels_membership_periods_id_idx";
  ALTER TABLE "members" DROP COLUMN "birth_date";
  ALTER TABLE "members" DROP COLUMN "gender";
  ALTER TABLE "members" DROP COLUMN "phone";
  ALTER TABLE "members" DROP COLUMN "email";
  ALTER TABLE "members" DROP COLUMN "country";
  ALTER TABLE "members" DROP COLUMN "province";
  ALTER TABLE "members" DROP COLUMN "city";
  ALTER TABLE "members" DROP COLUMN "address";
  ALTER TABLE "members" DROP COLUMN "language";
  ALTER TABLE "members" DROP COLUMN "occupation";
  ALTER TABLE "members" DROP COLUMN "fee_type";
  ALTER TABLE "members" DROP COLUMN "congress_number";
  ALTER TABLE "members" DROP COLUMN "congress_member";
  ALTER TABLE "members" DROP COLUMN "card_printed";
  ALTER TABLE "members" DROP COLUMN "deactivation_reason";
  ALTER TABLE "members" DROP COLUMN "account_status";
  ALTER TABLE "members" DROP COLUMN "account_activated_at";
  ALTER TABLE "members" DROP COLUMN "last_sign_in_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "membership_periods_id";
  DROP TYPE "public"."enum_members_gender";
  DROP TYPE "public"."enum_members_country";
  DROP TYPE "public"."enum_members_province";
  DROP TYPE "public"."enum_members_language";
  DROP TYPE "public"."enum_members_fee_type";
  DROP TYPE "public"."enum_members_account_status";`)
}
