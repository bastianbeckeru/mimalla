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
  },
  (t) => [
    index("proposal_curriculum_id_idx").on(t.curriculumId),
    index("proposal_base_revision_id_idx").on(t.baseRevisionId),
    index("proposal_author_id_idx").on(t.authorId),
    check(
      "proposal_status_check",
      sql`${t.status} in (${sql.raw(PROPOSAL_STATUSES.map((s) => `'${s}'`).join(", "))})`,
    ),
  ],
);
