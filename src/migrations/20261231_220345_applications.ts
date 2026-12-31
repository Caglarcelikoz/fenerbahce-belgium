import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_applications_gender" AS ENUM('female', 'male', 'other');
  CREATE TYPE "public"."enum_applications_country" AS ENUM('BE', 'UM', 'VI', 'AF', 'AX', 'DE', 'US', 'AS', 'AD', 'AO', 'AI', 'AQ', 'AG', 'AR', 'AL', 'AW', 'AU', 'AT', 'AZ', 'BS', 'BH', 'BD', 'BB', 'EH', 'BY', 'BZ', 'BJ', 'BM', 'AE', 'GB', 'BO', 'BA', 'BW', 'BV', 'BR', 'IO', 'VG', 'BN', 'BG', 'BF', 'BI', 'BT', 'CV', 'KY', 'GI', 'DZ', 'CX', 'DJ', 'CC', 'CK', 'CI', 'CW', 'TD', 'CZ', 'CN', 'HK', 'MO', 'DK', 'DO', 'DM', 'EC', 'GQ', 'SV', 'ID', 'ER', 'AM', 'EE', 'SZ', 'ET', 'FK', 'FO', 'MA', 'FJ', 'PH', 'PS', 'FI', 'FR', 'GF', 'TF', 'PF', 'GA', 'GM', 'GH', 'GN', 'GW', 'GD', 'GL', 'GP', 'GU', 'GT', 'GG', 'GY', 'ZA', 'GS', 'KR', 'SS', 'GE', 'HT', 'HM', 'HR', 'IN', 'NL', 'HN', 'IQ', 'IR', 'IE', 'ES', 'IL', 'SE', 'CH', 'IT', 'IS', 'JM', 'JP', 'JE', 'KH', 'CM', 'CA', 'ME', 'BQ', 'QA', 'KZ', 'KE', 'CY', 'KG', 'KI', 'CO', 'KM', 'CG', 'CD', 'XK', 'CR', 'KW', 'KP', 'MK', 'MP', 'CU', 'LA', 'LS', 'LV', 'LR', 'LY', 'LI', 'LT', 'LB', 'LU', 'HU', 'MG', 'MW', 'MV', 'MY', 'ML', 'MT', 'IM', 'MH', 'MQ', 'MU', 'YT', 'MX', 'EG', 'FM', 'MN', 'MD', 'MC', 'MS', 'MR', 'MZ', 'MM', 'NA', 'NR', 'NP', 'NE', 'NG', 'NI', 'NU', 'NF', 'NO', 'CF', 'UZ', 'PK', 'PW', 'PA', 'PG', 'PY', 'PE', 'PN', 'PL', 'PT', 'PR', 'RE', 'RO', 'RW', 'RU', 'BL', 'SH', 'KN', 'LC', 'MF', 'PM', 'VC', 'WS', 'SM', 'ST', 'SN', 'SC', 'RS', 'SL', 'SG', 'SX', 'SK', 'SI', 'SB', 'SO', 'LK', 'SD', 'SR', 'SY', 'SA', 'SJ', 'CL', 'TJ', 'TZ', 'TH', 'TW', 'TL', 'TG', 'TK', 'TO', 'TT', 'TN', 'TC', 'TV', 'TR', 'TM', 'UG', 'UA', 'OM', 'UY', 'JO', 'VU', 'VA', 'VE', 'VN', 'WF', 'YE', 'NC', 'NZ', 'GR', 'ZM', 'ZW');
  CREATE TYPE "public"."enum_applications_province" AS ENUM('BE10', 'BE21', 'BE22', 'BE23', 'BE24', 'BE25', 'BE31', 'BE32', 'BE33', 'BE34', 'BE35');
  CREATE TYPE "public"."enum_applications_language" AS ENUM('tr', 'nl', 'fr', 'en');
  CREATE TYPE "public"."enum_application_form_questions_kind" AS ENUM('text', 'long', 'yes-no', 'choice');
  CREATE TABLE "applications_references" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"email" varchar,
  	"phone" varchar
  );
  
  CREATE TABLE "applications_answers" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"question" varchar NOT NULL,
  	"answer" varchar NOT NULL
  );
  
  CREATE TABLE "applications" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"first_name" varchar NOT NULL,
  	"last_name" varchar NOT NULL,
  	"birth_date" timestamp(3) with time zone NOT NULL,
  	"gender" "enum_applications_gender",
  	"phone" varchar NOT NULL,
  	"email" varchar NOT NULL,
  	"country" "enum_applications_country" NOT NULL,
  	"province" "enum_applications_province",
  	"city" varchar,
  	"address" varchar NOT NULL,
  	"language" "enum_applications_language" NOT NULL,
  	"occupation" varchar NOT NULL,
  	"congress_number" varchar,
  	"bylaws_version" varchar NOT NULL,
  	"key" varchar NOT NULL,
  	"source" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "tasks" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"link" varchar NOT NULL,
  	"due_on" timestamp(3) with time zone NOT NULL,
  	"done" boolean DEFAULT false NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "application_form_questions_choices" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "application_form_questions_choices_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "application_form_questions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"kind" "enum_application_form_questions_kind" DEFAULT 'text' NOT NULL,
  	"required" boolean DEFAULT false,
  	"visible" boolean DEFAULT true
  );
  
  CREATE TABLE "application_form_questions_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "application_form" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"open" boolean DEFAULT false,
  	"bylaws_version" varchar,
  	"bylaws_page" varchar DEFAULT '/sayfa/tuzuk' NOT NULL,
  	"privacy_page" varchar DEFAULT '/sayfa/gizlilik' NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "application_form_locales" (
  	"warning" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "application_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "application_texts_locales" (
  	"jo_title" varchar,
  	"jo_intro" varchar,
  	"jo_closed_title" varchar,
  	"jo_closed_text" varchar,
  	"jo_warning" varchar,
  	"jo_where" varchar,
  	"jo_map" varchar,
  	"jo_country" varchar,
  	"jo_others" varchar,
  	"jo_province" varchar,
  	"jo_choose" varchar,
  	"jo_city" varchar,
  	"jo_address" varchar,
  	"jo_address_hint" varchar,
  	"jo_you" varchar,
  	"jo_first_name" varchar,
  	"jo_last_name" varchar,
  	"jo_birth_date" varchar,
  	"jo_gender" varchar,
  	"jo_no_gender" varchar,
  	"jo_female" varchar,
  	"jo_male" varchar,
  	"jo_other" varchar,
  	"jo_email" varchar,
  	"jo_phone" varchar,
  	"jo_phone_hint" varchar,
  	"jo_occupation" varchar,
  	"jo_occupation_hint" varchar,
  	"jo_congress" varchar,
  	"jo_congress_hint" varchar,
  	"jo_optional" varchar,
  	"jo_identity" varchar,
  	"jo_belgian" varchar,
  	"jo_belgian_hint" varchar,
  	"jo_turkish" varchar,
  	"jo_one_number" varchar,
  	"jo_no_number" varchar,
  	"jo_no_number_text" varchar,
  	"jo_portrait" varchar,
  	"jo_portrait_hint" varchar,
  	"jo_copy" varchar,
  	"jo_copy_hint" varchar,
  	"jo_copy_notice" varchar,
  	"jo_pick" varchar,
  	"jo_pick_other" varchar,
  	"jo_preparing" varchar,
  	"jo_references" varchar,
  	"jo_references_hint" varchar,
  	"jo_reference" varchar,
  	"jo_reference_name" varchar,
  	"jo_reference_contact" varchar,
  	"jo_no_references" varchar,
  	"jo_questions" varchar,
  	"jo_yes" varchar,
  	"jo_no" varchar,
  	"jo_bylaws" varchar,
  	"jo_bylaws_link" varchar,
  	"jo_privacy" varchar,
  	"jo_privacy_link" varchar,
  	"jo_fee" varchar,
  	"jo_fee_unknown" varchar,
  	"jo_fee_text" varchar,
  	"jo_send" varchar,
  	"jo_sending" varchar,
  	"jo_young" varchar,
  	"jo_done_title" varchar,
  	"jo_done_text" varchar,
  	"jo_check" varchar,
  	"jo_required" varchar,
  	"jo_bad_email" varchar,
  	"jo_bad_phone" varchar,
  	"jo_bad_date" varchar,
  	"jo_bad_number" varchar,
  	"jo_need_number" varchar,
  	"jo_bad_contact" varchar,
  	"jo_same_reference" varchar,
  	"jo_own_reference" varchar,
  	"jo_need_tick" varchar,
  	"jo_bad_photo" varchar,
  	"jo_bad_copy" varchar,
  	"jo_too_large" varchar,
  	"jo_too_many" varchar,
  	"jo_failed" varchar,
  	"reviewed" boolean,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "private_files" ALTER COLUMN "member_id" DROP NOT NULL;
  ALTER TABLE "identity_records" ALTER COLUMN "member_id" DROP NOT NULL;
  ALTER TABLE "private_files" ADD COLUMN "application_id" integer;
  ALTER TABLE "identity_records" ADD COLUMN "application_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "applications_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "tasks_id" integer;
  ALTER TABLE "messages_locales" ADD COLUMN "application_received_subject" varchar;
  ALTER TABLE "messages_locales" ADD COLUMN "application_received_text" varchar;
  ALTER TABLE "applications_references" ADD CONSTRAINT "applications_references_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "applications_answers" ADD CONSTRAINT "applications_answers_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "application_form_questions_choices" ADD CONSTRAINT "application_form_questions_choices_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."application_form_questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "application_form_questions_choices_locales" ADD CONSTRAINT "application_form_questions_choices_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."application_form_questions_choices"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "application_form_questions" ADD CONSTRAINT "application_form_questions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."application_form"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "application_form_questions_locales" ADD CONSTRAINT "application_form_questions_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."application_form_questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "application_form_locales" ADD CONSTRAINT "application_form_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."application_form"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "application_texts_locales" ADD CONSTRAINT "application_texts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."application_texts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "applications_references_order_idx" ON "applications_references" USING btree ("_order");
  CREATE INDEX "applications_references_parent_id_idx" ON "applications_references" USING btree ("_parent_id");
  CREATE INDEX "applications_answers_order_idx" ON "applications_answers" USING btree ("_order");
  CREATE INDEX "applications_answers_parent_id_idx" ON "applications_answers" USING btree ("_parent_id");
  CREATE INDEX "applications_email_idx" ON "applications" USING btree ("email");
  CREATE UNIQUE INDEX "applications_key_idx" ON "applications" USING btree ("key");
  CREATE INDEX "applications_source_idx" ON "applications" USING btree ("source");
  CREATE INDEX "applications_updated_at_idx" ON "applications" USING btree ("updated_at");
  CREATE INDEX "applications_created_at_idx" ON "applications" USING btree ("created_at");
  CREATE INDEX "tasks_done_idx" ON "tasks" USING btree ("done");
  CREATE INDEX "tasks_updated_at_idx" ON "tasks" USING btree ("updated_at");
  CREATE INDEX "tasks_created_at_idx" ON "tasks" USING btree ("created_at");
  CREATE INDEX "application_form_questions_choices_order_idx" ON "application_form_questions_choices" USING btree ("_order");
  CREATE INDEX "application_form_questions_choices_parent_id_idx" ON "application_form_questions_choices" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "application_form_questions_choices_locales_locale_parent_id_" ON "application_form_questions_choices_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "application_form_questions_choices_locales_parent_id_idx" ON "application_form_questions_choices_locales" USING btree ("_parent_id");
  CREATE INDEX "application_form_questions_order_idx" ON "application_form_questions" USING btree ("_order");
  CREATE INDEX "application_form_questions_parent_id_idx" ON "application_form_questions" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "application_form_questions_locales_locale_parent_id_unique" ON "application_form_questions_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "application_form_questions_locales_parent_id_idx" ON "application_form_questions_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "application_form_locales_locale_parent_id_unique" ON "application_form_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "application_form_locales_parent_id_idx" ON "application_form_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "application_texts_locales_locale_parent_id_unique" ON "application_texts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "application_texts_locales_parent_id_idx" ON "application_texts_locales" USING btree ("_parent_id");
  ALTER TABLE "private_files" ADD CONSTRAINT "private_files_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "identity_records" ADD CONSTRAINT "identity_records_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_applications_fk" FOREIGN KEY ("applications_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tasks_fk" FOREIGN KEY ("tasks_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "private_files_application_idx" ON "private_files" USING btree ("application_id");
  CREATE INDEX "identity_records_application_idx" ON "identity_records" USING btree ("application_id");
  CREATE UNIQUE INDEX "application_kind_idx" ON "identity_records" USING btree ("application_id","kind");
  CREATE INDEX "payload_locked_documents_rels_applications_id_idx" ON "payload_locked_documents_rels" USING btree ("applications_id");
  CREATE INDEX "payload_locked_documents_rels_tasks_id_idx" ON "payload_locked_documents_rels" USING btree ("tasks_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "applications_references" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "applications_answers" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "applications" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "tasks" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "application_form_questions_choices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "application_form_questions_choices_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "application_form_questions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "application_form_questions_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "application_form" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "application_form_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "application_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "application_texts_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "applications_references" CASCADE;
  DROP TABLE "applications_answers" CASCADE;
  DROP TABLE "applications" CASCADE;
  DROP TABLE "tasks" CASCADE;
  DROP TABLE "application_form_questions_choices" CASCADE;
  DROP TABLE "application_form_questions_choices_locales" CASCADE;
  DROP TABLE "application_form_questions" CASCADE;
  DROP TABLE "application_form_questions_locales" CASCADE;
  DROP TABLE "application_form" CASCADE;
  DROP TABLE "application_form_locales" CASCADE;
  DROP TABLE "application_texts" CASCADE;
  DROP TABLE "application_texts_locales" CASCADE;
  ALTER TABLE "private_files" DROP CONSTRAINT "private_files_application_id_applications_id_fk";
  
  ALTER TABLE "identity_records" DROP CONSTRAINT "identity_records_application_id_applications_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_applications_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_tasks_fk";
  
  DROP INDEX "private_files_application_idx";
  DROP INDEX "identity_records_application_idx";
  DROP INDEX "application_kind_idx";
  DROP INDEX "payload_locked_documents_rels_applications_id_idx";
  DROP INDEX "payload_locked_documents_rels_tasks_id_idx";
  ALTER TABLE "private_files" ALTER COLUMN "member_id" SET NOT NULL;
  ALTER TABLE "identity_records" ALTER COLUMN "member_id" SET NOT NULL;
  ALTER TABLE "private_files" DROP COLUMN "application_id";
  ALTER TABLE "identity_records" DROP COLUMN "application_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "applications_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "tasks_id";
  ALTER TABLE "messages_locales" DROP COLUMN "application_received_subject";
  ALTER TABLE "messages_locales" DROP COLUMN "application_received_text";
  DROP TYPE "public"."enum_applications_gender";
  DROP TYPE "public"."enum_applications_country";
  DROP TYPE "public"."enum_applications_province";
  DROP TYPE "public"."enum_applications_language";
  DROP TYPE "public"."enum_application_form_questions_kind";`)
}
