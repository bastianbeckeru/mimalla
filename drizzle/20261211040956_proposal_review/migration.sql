CREATE TABLE "comment" (
	"id" text PRIMARY KEY,
	"proposal_id" text NOT NULL,
	"author_id" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "proposal_review" (
	"proposal_id" text,
	"reviewer_id" text,
	"verdict" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "proposal_review_pkey" PRIMARY KEY("proposal_id","reviewer_id"),
	CONSTRAINT "proposal_review_verdict_check" CHECK ("verdict" in ('approval', 'objection'))
);
--> statement-breakpoint
ALTER TABLE "proposal" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "proposal" ADD COLUMN "resolved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "proposal" ADD COLUMN "resolved_by_id" text;--> statement-breakpoint
ALTER TABLE "proposal" ADD COLUMN "merged_revision_id" text;--> statement-breakpoint
CREATE INDEX "comment_proposal_id_idx" ON "comment" ("proposal_id");--> statement-breakpoint
CREATE INDEX "comment_author_id_idx" ON "comment" ("author_id");--> statement-breakpoint
CREATE INDEX "proposal_resolved_by_id_idx" ON "proposal" ("resolved_by_id");--> statement-breakpoint
CREATE INDEX "proposal_merged_revision_id_idx" ON "proposal" ("merged_revision_id");--> statement-breakpoint
CREATE INDEX "proposal_review_proposal_id_idx" ON "proposal_review" ("proposal_id");--> statement-breakpoint
CREATE INDEX "proposal_review_reviewer_id_idx" ON "proposal_review" ("reviewer_id");--> statement-breakpoint
ALTER TABLE "comment" ADD CONSTRAINT "comment_proposal_id_proposal_id_fkey" FOREIGN KEY ("proposal_id") REFERENCES "proposal"("id");--> statement-breakpoint
ALTER TABLE "comment" ADD CONSTRAINT "comment_author_id_user_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "proposal" ADD CONSTRAINT "proposal_resolved_by_id_user_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "proposal" ADD CONSTRAINT "proposal_merged_revision_id_revision_id_fkey" FOREIGN KEY ("merged_revision_id") REFERENCES "revision"("id");--> statement-breakpoint
ALTER TABLE "proposal_review" ADD CONSTRAINT "proposal_review_proposal_id_proposal_id_fkey" FOREIGN KEY ("proposal_id") REFERENCES "proposal"("id");--> statement-breakpoint
ALTER TABLE "proposal_review" ADD CONSTRAINT "proposal_review_reviewer_id_user_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "user"("id");--> statement-breakpoint
UPDATE "proposal" SET "updated_at" = "created_at";