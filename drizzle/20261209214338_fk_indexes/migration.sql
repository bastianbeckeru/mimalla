CREATE INDEX "account_user_id_idx" ON "account" ("user_id");--> statement-breakpoint
CREATE INDEX "session_user_id_idx" ON "session" ("user_id");--> statement-breakpoint
CREATE INDEX "revision_curriculum_id_idx" ON "revision" ("curriculum_id");--> statement-breakpoint
CREATE INDEX "revision_author_id_idx" ON "revision" ("author_id");