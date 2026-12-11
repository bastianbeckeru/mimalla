import type { Database } from "@/server/db/database";
import {
  CURRICULUM_IN_CATALOG,
  describeCurriculum,
  PERSON,
} from "@/server/db/queries/proposals";

export async function findCurriculumSummary(
  db: Database,
  curriculumId: string,
) {
  const found = await db.query.curriculum.findFirst({
    ...CURRICULUM_IN_CATALOG,
    with: {
      ...CURRICULUM_IN_CATALOG.with,
      maintainers: {
        columns: {},
        with: { user: PERSON },
        orderBy: { createdAt: "asc" },
      },
    },
    where: { id: curriculumId },
  });
  if (!found) return null;
  return {
    ...describeCurriculum(found),
    isArchived: found.status === "archived",
    maintainers: found.maintainers.map(({ user }) => user),
  };
}

export async function listRevisions(db: Database, curriculumId: string) {
  const revisions = await db.query.revision.findMany({
    columns: { id: true, message: true, createdAt: true },
    where: { curriculumId },
    with: {
      author: PERSON,
      mergedProposals: { columns: { id: true }, limit: 1 },
    },
    orderBy: { createdAt: "desc" },
  });
  return revisions.map(({ mergedProposals, ...fields }) => ({
    ...fields,
    proposalId: mergedProposals[0]?.id ?? null,
  }));
}
