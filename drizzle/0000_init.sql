CREATE TABLE "ledger" (
	"id" serial PRIMARY KEY NOT NULL,
	"video_id" integer NOT NULL,
	"kind" text NOT NULL,
	"source" text NOT NULL,
	"cents" integer NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"sync_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ledger_sync_key_unique" UNIQUE("sync_key")
);
--> statement-breakpoint
CREATE TABLE "links" (
	"id" serial PRIMARY KEY NOT NULL,
	"video_id" integer NOT NULL,
	"kind" text NOT NULL,
	"label" text NOT NULL,
	"url" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "login_attempts" (
	"id" serial PRIMARY KEY NOT NULL,
	"ip" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "niches" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"brief" text DEFAULT '' NOT NULL,
	"weights" jsonb NOT NULL,
	"hourly_rate_cents" integer DEFAULT 0 NOT NULL,
	"store_url" text DEFAULT '' NOT NULL,
	"amazon_tag" text DEFAULT '' NOT NULL,
	"ebay_campaign_id" text DEFAULT '' NOT NULL,
	"youtube_channel_id" text,
	"youtube_channel_title" text,
	"youtube_token" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "niches_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "options" (
	"id" serial PRIMARY KEY NOT NULL,
	"topic_id" integer NOT NULL,
	"angle" text NOT NULL,
	"hook" text NOT NULL,
	"outline" jsonb NOT NULL,
	"titles" jsonb NOT NULL,
	"thumbnails" jsonb NOT NULL,
	"products" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sources" (
	"id" serial PRIMARY KEY NOT NULL,
	"niche_id" integer NOT NULL,
	"kind" text NOT NULL,
	"value" text NOT NULL,
	"last_error" text,
	"last_run_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "topics" (
	"id" serial PRIMARY KEY NOT NULL,
	"niche_id" integer NOT NULL,
	"key" text NOT NULL,
	"title" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"url" text DEFAULT '' NOT NULL,
	"origin" text NOT NULL,
	"kind" text NOT NULL,
	"evidence" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" text DEFAULT 'inbox' NOT NULL,
	"reject_reason" text,
	"signals" jsonb,
	"score" integer,
	"score_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "videos" (
	"id" serial PRIMARY KEY NOT NULL,
	"niche_id" integer NOT NULL,
	"topic_id" integer NOT NULL,
	"option_id" integer,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"script" text DEFAULT '' NOT NULL,
	"claims" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"checks" jsonb DEFAULT '{"mechanics":false,"original":false,"watched":false}'::jsonb NOT NULL,
	"realistic_ai" boolean,
	"predicted_score" integer,
	"review_minutes" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'making' NOT NULL,
	"youtube_id" text,
	"privacy" text,
	"uploaded_at" timestamp with time zone,
	"views" integer DEFAULT 0 NOT NULL,
	"minutes_watched" real DEFAULT 0 NOT NULL,
	"average_seconds" integer DEFAULT 0 NOT NULL,
	"synced_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "videos_topic_id_unique" UNIQUE("topic_id"),
	CONSTRAINT "videos_youtube_id_unique" UNIQUE("youtube_id")
);
--> statement-breakpoint
ALTER TABLE "ledger" ADD CONSTRAINT "ledger_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "links" ADD CONSTRAINT "links_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "options" ADD CONSTRAINT "options_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sources" ADD CONSTRAINT "sources_niche_id_niches_id_fk" FOREIGN KEY ("niche_id") REFERENCES "public"."niches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "topics" ADD CONSTRAINT "topics_niche_id_niches_id_fk" FOREIGN KEY ("niche_id") REFERENCES "public"."niches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "videos" ADD CONSTRAINT "videos_niche_id_niches_id_fk" FOREIGN KEY ("niche_id") REFERENCES "public"."niches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "videos" ADD CONSTRAINT "videos_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "videos" ADD CONSTRAINT "videos_option_id_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."options"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ledger_video" ON "ledger" USING btree ("video_id");--> statement-breakpoint
CREATE INDEX "login_attempts_ip" ON "login_attempts" USING btree ("ip","at");--> statement-breakpoint
CREATE UNIQUE INDEX "sources_unique" ON "sources" USING btree ("niche_id","kind","value");--> statement-breakpoint
CREATE UNIQUE INDEX "topics_unique" ON "topics" USING btree ("niche_id","key");--> statement-breakpoint
CREATE INDEX "topics_status" ON "topics" USING btree ("niche_id","status");