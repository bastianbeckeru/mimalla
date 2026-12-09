CREATE TABLE "maintainer" (
	"curriculum_id" text,
	"user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "maintainer_pkey" PRIMARY KEY("curriculum_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "proposal" (
	"id" text PRIMARY KEY,
	"curriculum_id" text NOT NULL,
	"base_revision_id" text NOT NULL,
	"author_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"content" jsonb NOT NULL,
	"content_hash" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "proposal_status_check" CHECK ("status" in ('open', 'merged', 'closed'))
);
--> statement-breakpoint
CREATE INDEX "maintainer_curriculum_id_idx" ON "maintainer" ("curriculum_id");--> statement-breakpoint
CREATE INDEX "maintainer_user_id_idx" ON "maintainer" ("user_id");--> statement-breakpoint
CREATE INDEX "proposal_curriculum_id_idx" ON "proposal" ("curriculum_id");--> statement-breakpoint
CREATE INDEX "proposal_base_revision_id_idx" ON "proposal" ("base_revision_id");--> statement-breakpoint
CREATE INDEX "proposal_author_id_idx" ON "proposal" ("author_id");--> statement-breakpoint
ALTER TABLE "maintainer" ADD CONSTRAINT "maintainer_curriculum_id_curriculum_id_fkey" FOREIGN KEY ("curriculum_id") REFERENCES "curriculum"("id");--> statement-breakpoint
ALTER TABLE "maintainer" ADD CONSTRAINT "maintainer_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "proposal" ADD CONSTRAINT "proposal_curriculum_id_curriculum_id_fkey" FOREIGN KEY ("curriculum_id") REFERENCES "curriculum"("id");--> statement-breakpoint
ALTER TABLE "proposal" ADD CONSTRAINT "proposal_base_revision_id_revision_id_fkey" FOREIGN KEY ("base_revision_id") REFERENCES "revision"("id");--> statement-breakpoint
ALTER TABLE "proposal" ADD CONSTRAINT "proposal_author_id_user_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user"("id");