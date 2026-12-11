import { sql } from "drizzle-orm";
import {
  check,
  index,
  jsonb,
  primaryKey,
  snakeCase,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { pk } from "@/server/db/columns";
import { user } from "@/server/db/schema/auth";
import { curriculum, revision } from "@/server/db/schema/curriculums";

export const PROPOSAL_STATUSES = ["open", "merged", "closed"] as const;

export const REVIEW_VERDICTS = ["approval", "objection"] as const;

const inList = (values: readonly string[]) =>
  sql.raw(values.map((value) => `'${value}'`).join(", "));

export const maintainer = snakeCase.table(
  "maintainer",
  {
    curriculumId: text()
      .notNull()
      .references(() => curriculum.id),
    userId: text()
      .notNull()
      .references(() => user.id),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({
      name: "maintainer_pkey",
      columns: [t.curriculumId, t.userId],
    }),
    index("maintainer_curriculum_id_idx").on(t.curriculumId),
    index("maintainer_user_id_idx").on(t.userId),
  ],
);

export const proposal = snakeCase.table(
  "proposal",
  {
    id: pk("proposal"),
    curriculumId: text()
      .notNull()
      .references(() => curriculum.id),
    baseRevisionId: text()
      .notNull()
      .references(() => revision.id),
    authorId: text()
      .notNull()
      .references(() => user.id),
    title: text().notNull(),
    description: text().notNull().default(""),
    content: jsonb().notNull(),
    contentHash: text().notNull(),
    status: text({ enum: PROPOSAL_STATUSES }).notNull().default("open"),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp({ withTimezone: true }),
    resolvedById: text().references(() => user.id),
    mergedRevisionId: text().references(() => revision.id),
  },
  (t) => [
    index("proposal_curriculum_id_idx").on(t.curriculumId),
    index("proposal_base_revision_id_idx").on(t.baseRevisionId),
    index("proposal_author_id_idx").on(t.authorId),
    index("proposal_resolved_by_id_idx").on(t.resolvedById),
    index("proposal_merged_revision_id_idx").on(t.mergedRevisionId),
    check(
      "proposal_status_check",
      sql`${t.status} in (${inList(PROPOSAL_STATUSES)})`,
    ),
  ],
);

export const proposalReview = snakeCase.table(
  "proposal_review",
  {
    proposalId: text()
      .notNull()
      .references(() => proposal.id),
    reviewerId: text()
      .notNull()
      .references(() => user.id),
    verdict: text({ enum: REVIEW_VERDICTS }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({
      name: "proposal_review_pkey",
      columns: [t.proposalId, t.reviewerId],
    }),
    index("proposal_review_proposal_id_idx").on(t.proposalId),
    index("proposal_review_reviewer_id_idx").on(t.reviewerId),
    check(
      "proposal_review_verdict_check",
      sql`${t.verdict} in (${inList(REVIEW_VERDICTS)})`,
    ),
  ],
);

export const comment = snakeCase.table(
  "comment",
  {
    id: pk("comment"),
    proposalId: text()
      .notNull()
      .references(() => proposal.id),
    authorId: text()
      .notNull()
      .references(() => user.id),
    body: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("comment_proposal_id_idx").on(t.proposalId),
    index("comment_author_id_idx").on(t.authorId),
  ],
);
