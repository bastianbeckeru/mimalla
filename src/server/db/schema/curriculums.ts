import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  check,
  index,
  integer,
  jsonb,
  snakeCase,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { pk } from "@/server/db/columns";
import { user } from "@/server/db/schema/auth";
import { program } from "@/server/db/schema/catalog";

const CURRICULUM_STATUSES = ["published", "archived"] as const;

export const curriculum = snakeCase.table(
  "curriculum",
  {
    id: pk("curriculum"),
    programId: text()
      .notNull()
      .references(() => program.id),
    effectiveYear: integer().notNull(),
    status: text({ enum: CURRICULUM_STATUSES }).notNull().default("published"),
    currentRevisionId: text().references((): AnyPgColumn => revision.id),
    verifiedRevisionId: text().references((): AnyPgColumn => revision.id),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("curriculum_program_id_effective_year_key").on(
      t.programId,
      t.effectiveYear,
    ),
    check(
      "curriculum_status_check",
      sql`${t.status} in (${sql.raw(CURRICULUM_STATUSES.map((s) => `'${s}'`).join(", "))})`,
    ),
  ],
);

export const revision = snakeCase.table(
  "revision",
  {
    id: pk("revision"),
    curriculumId: text()
      .notNull()
      .references(() => curriculum.id),
    parentRevisionId: text().references((): AnyPgColumn => revision.id),
    content: jsonb().notNull(),
    contentHash: text().notNull(),
    authorId: text()
      .notNull()
      .references(() => user.id),
    message: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("revision_curriculum_id_idx").on(t.curriculumId),
    index("revision_author_id_idx").on(t.authorId),
  ],
);
