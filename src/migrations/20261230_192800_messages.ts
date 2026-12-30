import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_sent_messages_status" AS ENUM('waiting', 'by-hand', 'sent', 'failed');
  CREATE TABLE "sent_messages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"cause" varchar NOT NULL,
  	"message" varchar NOT NULL,
  	"language" varchar NOT NULL,
  	"name" varchar NOT NULL,
  	"email" varchar,
  	"phone" varchar,
  	"member_id" integer,
  	"status" "enum_sent_messages_status" NOT NULL,
  	"subject" varchar NOT NULL,
  	"text" varchar,
  	"attempts" numeric DEFAULT 0 NOT NULL,
  	"next_attempt_at" timestamp(3) with time zone,
  	"sent_at" timestamp(3) with time zone,
  	"error" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "messages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"board_code_subject" varchar,
  	"board_code_text" varchar,
  	"board_invitation_subject" varchar,
  	"board_invitation_text" varchar,
  	"board_password_subject" varchar,
  	"board_password_text" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "messages_locales" (
  	"reference_request_subject" varchar,
  	"reference_request_text" varchar,
  	"new_reference_subject" varchar,
  	"new_reference_text" varchar,
  	"missing_information_subject" varchar,
  	"missing_information_text" varchar,
  	"approved_subject" varchar,
  	"approved_text" varchar,
  	"welcome_subject" varchar,
  	"welcome_text" varchar,
  	"rejected_subject" varchar,
  	"rejected_text" varchar,
  	"reminder_subject" varchar,
  	"reminder_text" varchar,
  	"renewed_subject" varchar,
  	"renewed_text" varchar,
  	"activation_subject" varchar,
  	"activation_text" varchar,
  	"sign_in_subject" varchar,
  	"sign_in_text" varchar,
  	"ticket_given_subject" varchar,
  	"ticket_given_text" varchar,
  	"ticket_reserve_subject" varchar,
  	"ticket_reserve_text" varchar,
  	"event_registration_subject" varchar,
  	"event_registration_text" varchar,
  	"match_time_changed_subject" varchar,
  	"match_time_changed_text" varchar,
  	"reviewed" boolean,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "sent_messages_id" integer;
  ALTER TABLE "sent_messages" ADD CONSTRAINT "sent_messages_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "messages_locales" ADD CONSTRAINT "messages_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."messages"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "sent_messages_cause_idx" ON "sent_messages" USING btree ("cause");
  CREATE INDEX "sent_messages_member_idx" ON "sent_messages" USING btree ("member_id");
  CREATE INDEX "sent_messages_status_idx" ON "sent_messages" USING btree ("status");
  CREATE INDEX "sent_messages_updated_at_idx" ON "sent_messages" USING btree ("updated_at");
  CREATE INDEX "sent_messages_created_at_idx" ON "sent_messages" USING btree ("created_at");
  CREATE UNIQUE INDEX "messages_locales_locale_parent_id_unique" ON "messages_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "messages_locales_parent_id_idx" ON "messages_locales" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_sent_messages_fk" FOREIGN KEY ("sent_messages_id") REFERENCES "public"."sent_messages"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_sent_messages_id_idx" ON "payload_locked_documents_rels" USING btree ("sent_messages_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "sent_messages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "messages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "messages_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "sent_messages" CASCADE;
  DROP TABLE "messages" CASCADE;
  DROP TABLE "messages_locales" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_sent_messages_fk";
  
  DROP INDEX "payload_locked_documents_rels_sent_messages_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "sent_messages_id";
  DROP TYPE "public"."enum_sent_messages_status";`)
}
