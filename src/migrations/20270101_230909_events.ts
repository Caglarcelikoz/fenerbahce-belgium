import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_events_questions_kind" AS ENUM('text', 'long', 'yes-no', 'choice');
  CREATE TYPE "public"."enum_events_state" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_event_registrations_state" AS ENUM('registered', 'waiting', 'cancelled');
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'place-given' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'registration-cancelled' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'event-paid' BEFORE 'identity-deleted';
  ALTER TYPE "public"."enum_log_entries_action" ADD VALUE 'event-unpaid' BEFORE 'identity-deleted';
  CREATE TABLE "events_questions_choices" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "events_questions_choices_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "events_questions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"kind" "enum_events_questions_kind" DEFAULT 'text' NOT NULL,
  	"required" boolean DEFAULT false,
  	"visible" boolean DEFAULT true
  );
  
  CREATE TABLE "events_questions_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "events" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"photo_id" integer,
  	"starts_at" timestamp(3) with time zone NOT NULL,
  	"place" varchar NOT NULL,
  	"address" varchar,
  	"match_id" integer,
  	"registration" boolean DEFAULT true,
  	"members_only" boolean DEFAULT false,
  	"capacity" numeric,
  	"per_person" numeric DEFAULT 4 NOT NULL,
  	"price" numeric DEFAULT 0,
  	"cancel_until" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "events_locales" (
  	"title" varchar,
  	"body" jsonb,
  	"description" varchar,
  	"state" "enum_events_state" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "event_registrations_answers" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"question" varchar NOT NULL,
  	"answer" varchar NOT NULL
  );
  
  CREATE TABLE "event_registrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"event_id" integer NOT NULL,
  	"member_id" integer,
  	"name" varchar NOT NULL,
  	"email" varchar,
  	"language" varchar NOT NULL,
  	"places" numeric NOT NULL,
  	"state" "enum_event_registrations_state" NOT NULL,
  	"amount" numeric DEFAULT 0 NOT NULL,
  	"paid_on" timestamp(3) with time zone,
  	"code" varchar NOT NULL,
  	"source" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "event_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "event_texts_locales" (
  	"ev_title" varchar,
  	"ev_text" varchar,
  	"ev_empty" varchar,
  	"ev_past" varchar,
  	"ev_all" varchar,
  	"ev_when" varchar,
  	"ev_where" varchar,
  	"ev_price" varchar,
  	"ev_seats" varchar,
  	"ev_route" varchar,
  	"ev_free" varchar,
  	"ev_each" varchar,
  	"ev_members" varchar,
  	"ev_full" varchar,
  	"ev_join" varchar,
  	"ev_join_waiting" varchar,
  	"ev_full_text" varchar,
  	"ev_places" varchar,
  	"ev_as" varchar,
  	"ev_sign_in_first" varchar,
  	"ev_sign_in" varchar,
  	"ev_name" varchar,
  	"ev_email" varchar,
  	"ev_email_hint" varchar,
  	"ev_privacy" varchar,
  	"ev_members_text" varchar,
  	"ev_not_active" varchar,
  	"ev_over" varchar,
  	"ev_too_many" varchar,
  	"ev_sent" varchar,
  	"ev_sent_text" varchar,
  	"ev_waiting" varchar,
  	"ev_waiting_text" varchar,
  	"ev_cancelled" varchar,
  	"ev_mine" varchar,
  	"ev_mine_empty" varchar,
  	"ev_open" varchar,
  	"ev_code" varchar,
  	"ev_people" varchar,
  	"ev_pay" varchar,
  	"ev_pay_text" varchar,
  	"ev_pay_later" varchar,
  	"ev_paid" varchar,
  	"ev_cancel" varchar,
  	"ev_cancel_text" varchar,
  	"ev_cancel_paid" varchar,
  	"ev_cancel_sure" varchar,
  	"ev_too_late" varchar,
  	"ev_back" varchar,
  	"reviewed" boolean,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "news" ADD COLUMN "event_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "events_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "event_registrations_id" integer;
  ALTER TABLE "messages_locales" ADD COLUMN "event_to_pay_subject" varchar;
  ALTER TABLE "messages_locales" ADD COLUMN "event_to_pay_text" varchar;
  ALTER TABLE "messages_locales" ADD COLUMN "event_waiting_subject" varchar;
  ALTER TABLE "messages_locales" ADD COLUMN "event_waiting_text" varchar;
  ALTER TABLE "messages_locales" ADD COLUMN "event_cancelled_subject" varchar;
  ALTER TABLE "messages_locales" ADD COLUMN "event_cancelled_text" varchar;
  ALTER TABLE "events_questions_choices" ADD CONSTRAINT "events_questions_choices_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events_questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_questions_choices_locales" ADD CONSTRAINT "events_questions_choices_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events_questions_choices"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_questions" ADD CONSTRAINT "events_questions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_questions_locales" ADD CONSTRAINT "events_questions_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events_questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events" ADD CONSTRAINT "events_photo_id_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events" ADD CONSTRAINT "events_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events_locales" ADD CONSTRAINT "events_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "event_registrations_answers" ADD CONSTRAINT "event_registrations_answers_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."event_registrations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "event_registrations" ADD CONSTRAINT "event_registrations_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "event_registrations" ADD CONSTRAINT "event_registrations_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "event_texts_locales" ADD CONSTRAINT "event_texts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."event_texts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "events_questions_choices_order_idx" ON "events_questions_choices" USING btree ("_order");
  CREATE INDEX "events_questions_choices_parent_id_idx" ON "events_questions_choices" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "events_questions_choices_locales_locale_parent_id_unique" ON "events_questions_choices_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "events_questions_choices_locales_parent_id_idx" ON "events_questions_choices_locales" USING btree ("_parent_id");
  CREATE INDEX "events_questions_order_idx" ON "events_questions" USING btree ("_order");
  CREATE INDEX "events_questions_parent_id_idx" ON "events_questions" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "events_questions_locales_locale_parent_id_unique" ON "events_questions_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "events_questions_locales_parent_id_idx" ON "events_questions_locales" USING btree ("_parent_id");
  CREATE INDEX "events_photo_idx" ON "events" USING btree ("photo_id");
  CREATE INDEX "events_starts_at_idx" ON "events" USING btree ("starts_at");
  CREATE INDEX "events_match_idx" ON "events" USING btree ("match_id");
  CREATE INDEX "events_updated_at_idx" ON "events" USING btree ("updated_at");
  CREATE INDEX "events_created_at_idx" ON "events" USING btree ("created_at");
  CREATE UNIQUE INDEX "events_locales_locale_parent_id_unique" ON "events_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "events_locales_parent_id_idx" ON "events_locales" USING btree ("_parent_id");
  CREATE INDEX "event_registrations_answers_order_idx" ON "event_registrations_answers" USING btree ("_order");
  CREATE INDEX "event_registrations_answers_parent_id_idx" ON "event_registrations_answers" USING btree ("_parent_id");
  CREATE INDEX "event_registrations_event_idx" ON "event_registrations" USING btree ("event_id");
  CREATE INDEX "event_registrations_member_idx" ON "event_registrations" USING btree ("member_id");
  CREATE INDEX "event_registrations_state_idx" ON "event_registrations" USING btree ("state");
  CREATE UNIQUE INDEX "event_registrations_code_idx" ON "event_registrations" USING btree ("code");
  CREATE INDEX "event_registrations_source_idx" ON "event_registrations" USING btree ("source");
  CREATE INDEX "event_registrations_updated_at_idx" ON "event_registrations" USING btree ("updated_at");
  CREATE INDEX "event_registrations_created_at_idx" ON "event_registrations" USING btree ("created_at");
  CREATE UNIQUE INDEX "event_texts_locales_locale_parent_id_unique" ON "event_texts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "event_texts_locales_parent_id_idx" ON "event_texts_locales" USING btree ("_parent_id");
  ALTER TABLE "news" ADD CONSTRAINT "news_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_events_fk" FOREIGN KEY ("events_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_event_registrations_fk" FOREIGN KEY ("event_registrations_id") REFERENCES "public"."event_registrations"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "news_event_idx" ON "news" USING btree ("event_id");
  CREATE INDEX "payload_locked_documents_rels_events_id_idx" ON "payload_locked_documents_rels" USING btree ("events_id");
  CREATE INDEX "payload_locked_documents_rels_event_registrations_id_idx" ON "payload_locked_documents_rels" USING btree ("event_registrations_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "events_questions_choices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "events_questions_choices_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "events_questions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "events_questions_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "events" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "events_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "event_registrations_answers" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "event_registrations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "event_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "event_texts_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "events_questions_choices" CASCADE;
  DROP TABLE "events_questions_choices_locales" CASCADE;
  DROP TABLE "events_questions" CASCADE;
  DROP TABLE "events_questions_locales" CASCADE;
  DROP TABLE "events" CASCADE;
  DROP TABLE "events_locales" CASCADE;
  DROP TABLE "event_registrations_answers" CASCADE;
  DROP TABLE "event_registrations" CASCADE;
  DROP TABLE "event_texts" CASCADE;
  DROP TABLE "event_texts_locales" CASCADE;
  ALTER TABLE "news" DROP CONSTRAINT "news_event_id_events_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_events_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_event_registrations_fk";
  
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE text;
  DROP TYPE "public"."enum_log_entries_action";
  CREATE TYPE "public"."enum_log_entries_action" AS ENUM('created', 'changed', 'deleted', 'member-deactivated', 'member-reactivated', 'payment-confirmed', 'payment-reversed', 'exported', 'invited', 'user-changed', 'blocked', 'unblocked', 'password-reset', 'password-set', 'email-changed', 'recovery-codes-made', 'recovery-code-used', 'levels-changed', 'photo-saved', 'photo-deleted', 'identity-saved', 'identity-opened', 'identity-checked', 'reference-linked', 'reference-asked-again', 'reference-confirmed', 'reference-other', 'reference-taken', 'reference-returned', 'application-checked', 'application-unchecked', 'application-matched', 'application-asked', 'application-completed', 'application-approved', 'application-rejected', 'card-renewed', 'changed-own', 'members-imported', 'account-link-made', 'account-link-withdrawn', 'account-opened', 'waiting-confirmed', 'waiting-skipped', 'waiting-returned', 'identity-deleted');
  ALTER TABLE "log_entries" ALTER COLUMN "action" SET DATA TYPE "public"."enum_log_entries_action" USING "action"::"public"."enum_log_entries_action";
  DROP INDEX "news_event_idx";
  DROP INDEX "payload_locked_documents_rels_events_id_idx";
  DROP INDEX "payload_locked_documents_rels_event_registrations_id_idx";
  ALTER TABLE "news" DROP COLUMN "event_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "events_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "event_registrations_id";
  ALTER TABLE "messages_locales" DROP COLUMN "event_to_pay_subject";
  ALTER TABLE "messages_locales" DROP COLUMN "event_to_pay_text";
  ALTER TABLE "messages_locales" DROP COLUMN "event_waiting_subject";
  ALTER TABLE "messages_locales" DROP COLUMN "event_waiting_text";
  ALTER TABLE "messages_locales" DROP COLUMN "event_cancelled_subject";
  ALTER TABLE "messages_locales" DROP COLUMN "event_cancelled_text";
  DROP TYPE "public"."enum_events_questions_kind";
  DROP TYPE "public"."enum_events_state";
  DROP TYPE "public"."enum_event_registrations_state";`)
}
