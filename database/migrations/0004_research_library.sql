CREATE TABLE "research_article_exercises" (
	"article_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	CONSTRAINT "research_article_exercises_article_id_exercise_id_pk" PRIMARY KEY("article_id","exercise_id")
);
--> statement-breakpoint
CREATE TABLE "research_articles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"authors" text[] DEFAULT '{}'::text[] NOT NULL,
	"journal" text DEFAULT '' NOT NULL,
	"year" integer,
	"published_on" text,
	"research_type" text NOT NULL,
	"summary" text NOT NULL,
	"key_findings" text[] DEFAULT '{}'::text[] NOT NULL,
	"limitations" text[] DEFAULT '{}'::text[] NOT NULL,
	"practical_implications" text[] DEFAULT '{}'::text[] NOT NULL,
	"doi" text,
	"source_url" text DEFAULT '' NOT NULL,
	"full_text_url" text,
	"pmid" text,
	"categories" text[] DEFAULT '{}'::text[] NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"muscle_categories" text[] DEFAULT '{}'::text[] NOT NULL,
	"review_status" text DEFAULT 'ai_drafted' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "research_articles_slug_unique" UNIQUE("slug"),
	CONSTRAINT "research_articles_doi_unique" UNIQUE("doi")
);
--> statement-breakpoint
CREATE TABLE "research_bookmarks" (
	"user_id" uuid NOT NULL,
	"article_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "research_bookmarks_user_id_article_id_pk" PRIMARY KEY("user_id","article_id")
);
--> statement-breakpoint
CREATE TABLE "research_references" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"article_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"citation" text NOT NULL,
	"doi" text,
	"url" text
);
--> statement-breakpoint
CREATE TABLE "supplement_articles" (
	"supplement_id" uuid NOT NULL,
	"article_id" uuid NOT NULL,
	CONSTRAINT "supplement_articles_supplement_id_article_id_pk" PRIMARY KEY("supplement_id","article_id")
);
--> statement-breakpoint
CREATE TABLE "supplements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"what_it_is" text NOT NULL,
	"evidence" text NOT NULL,
	"evidence_level" text NOT NULL,
	"benefits" text[] DEFAULT '{}'::text[] NOT NULL,
	"limitations" text[] DEFAULT '{}'::text[] NOT NULL,
	"risks" text[] DEFAULT '{}'::text[] NOT NULL,
	"status" text DEFAULT 'published' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "supplements_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "research_article_exercises" ADD CONSTRAINT "research_article_exercises_article_id_research_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."research_articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_article_exercises" ADD CONSTRAINT "research_article_exercises_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_bookmarks" ADD CONSTRAINT "research_bookmarks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_bookmarks" ADD CONSTRAINT "research_bookmarks_article_id_research_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."research_articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_references" ADD CONSTRAINT "research_references_article_id_research_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."research_articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplement_articles" ADD CONSTRAINT "supplement_articles_supplement_id_supplements_id_fk" FOREIGN KEY ("supplement_id") REFERENCES "public"."supplements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplement_articles" ADD CONSTRAINT "supplement_articles_article_id_research_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."research_articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "research_articles_status_idx" ON "research_articles" USING btree ("status","year");--> statement-breakpoint
CREATE INDEX "research_references_article_idx" ON "research_references" USING btree ("article_id");