CREATE TYPE "public"."ai_usage_status" AS ENUM('ok', 'error');--> statement-breakpoint
CREATE TYPE "public"."coach_message_role" AS ENUM('user', 'assistant');--> statement-breakpoint
CREATE TYPE "public"."coach_message_source" AS ENUM('user', 'demo', 'live', 'safety', 'routing');--> statement-breakpoint
CREATE TABLE "ai_usage" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"coach_slug" text NOT NULL,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"input_tokens" integer DEFAULT 0 NOT NULL,
	"output_tokens" integer DEFAULT 0 NOT NULL,
	"cost_micro_usd" integer DEFAULT 0 NOT NULL,
	"status" "ai_usage_status" DEFAULT 'ok' NOT NULL,
	"error_code" text,
	"error_message" text,
	"latency_ms" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "coach_avatar_choices" (
	"user_id" uuid NOT NULL,
	"coach_slug" text NOT NULL,
	"avatar" text NOT NULL,
	CONSTRAINT "coach_avatar_choices_user_id_coach_slug_pk" PRIMARY KEY("user_id","coach_slug")
);
--> statement-breakpoint
CREATE TABLE "coach_conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"coach_slug" text NOT NULL,
	"title" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "coach_knowledge" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text,
	"coach_slug" text,
	"title" text NOT NULL,
	"keywords" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"content" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "coach_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"role" "coach_message_role" NOT NULL,
	"source" "coach_message_source" NOT NULL,
	"content" text NOT NULL,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "coaches" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"tagline" text NOT NULL,
	"description" text NOT NULL,
	"specialties" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"system_prompt" text NOT NULL,
	"response_rules" text NOT NULL,
	"retrieval" jsonb NOT NULL,
	"provider" text DEFAULT 'demo' NOT NULL,
	"model" text NOT NULL,
	"default_avatar" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coach_avatar_choices" ADD CONSTRAINT "coach_avatar_choices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coach_avatar_choices" ADD CONSTRAINT "coach_avatar_choices_coach_slug_coaches_slug_fk" FOREIGN KEY ("coach_slug") REFERENCES "public"."coaches"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coach_conversations" ADD CONSTRAINT "coach_conversations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coach_conversations" ADD CONSTRAINT "coach_conversations_coach_slug_coaches_slug_fk" FOREIGN KEY ("coach_slug") REFERENCES "public"."coaches"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coach_knowledge" ADD CONSTRAINT "coach_knowledge_coach_slug_coaches_slug_fk" FOREIGN KEY ("coach_slug") REFERENCES "public"."coaches"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coach_messages" ADD CONSTRAINT "coach_messages_conversation_id_coach_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."coach_conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coaches" ADD CONSTRAINT "coaches_slug_muscle_categories_slug_fk" FOREIGN KEY ("slug") REFERENCES "public"."muscle_categories"("slug") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_usage_created_idx" ON "ai_usage" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "ai_usage_user_created_idx" ON "ai_usage" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "coach_conversations_user_coach_idx" ON "coach_conversations" USING btree ("user_id","coach_slug","updated_at");--> statement-breakpoint
CREATE UNIQUE INDEX "coach_knowledge_key_unique" ON "coach_knowledge" USING btree ("key");--> statement-breakpoint
CREATE INDEX "coach_knowledge_coach_idx" ON "coach_knowledge" USING btree ("coach_slug");--> statement-breakpoint
CREATE INDEX "coach_messages_conversation_idx" ON "coach_messages" USING btree ("conversation_id","created_at");