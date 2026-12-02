CREATE TABLE "chat_usage" (
	"id" serial PRIMARY KEY NOT NULL,
	"subject_hash" text NOT NULL,
	"usage_date" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "chat_usage_subject_date_idx" ON "chat_usage" USING btree ("subject_hash","usage_date");