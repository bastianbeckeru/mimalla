CREATE TABLE "curriculum" (
	"id" text PRIMARY KEY,
	"program_id" text NOT NULL,
	"effective_year" integer NOT NULL,
	"status" text DEFAULT 'published' NOT NULL,
	"current_revision_id" text,
	"verified_revision_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "curriculum_program_id_effective_year_key" UNIQUE("program_id","effective_year"),
	CONSTRAINT "curriculum_status_check" CHECK ("status" in ('published', 'archived'))
);
--> statement-breakpoint
CREATE TABLE "revision" (
	"id" text PRIMARY KEY,
	"curriculum_id" text NOT NULL,
	"parent_revision_id" text,
	"content" jsonb NOT NULL,
	"content_hash" text NOT NULL,
	"author_id" text NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "curriculum" ADD CONSTRAINT "curriculum_program_id_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "program"("id");--> statement-breakpoint
ALTER TABLE "curriculum" ADD CONSTRAINT "curriculum_current_revision_id_revision_id_fkey" FOREIGN KEY ("current_revision_id") REFERENCES "revision"("id");--> statement-breakpoint
ALTER TABLE "curriculum" ADD CONSTRAINT "curriculum_verified_revision_id_revision_id_fkey" FOREIGN KEY ("verified_revision_id") REFERENCES "revision"("id");--> statement-breakpoint
ALTER TABLE "revision" ADD CONSTRAINT "revision_curriculum_id_curriculum_id_fkey" FOREIGN KEY ("curriculum_id") REFERENCES "curriculum"("id");--> statement-breakpoint
ALTER TABLE "revision" ADD CONSTRAINT "revision_parent_revision_id_revision_id_fkey" FOREIGN KEY ("parent_revision_id") REFERENCES "revision"("id");--> statement-breakpoint
ALTER TABLE "revision" ADD CONSTRAINT "revision_author_id_user_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user"("id");