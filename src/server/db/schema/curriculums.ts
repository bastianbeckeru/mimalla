import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  check,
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

export const CURRICULUM_STATUSES = ["published", "archived"] as const;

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
      sql`${t.status} in ('published', 'archived')`,
    ),
  ],
);

export const revision = snakeCase.table("revision", {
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
});
