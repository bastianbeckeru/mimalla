import { readRevisionContent } from "@/curriculum/import";
import type { Database } from "@/server/db/database";
import { toCurriculumPath } from "@/server/db/queries/catalog";

const CURRICULUM_IN_CATALOG = {
  columns: { effectiveYear: true },
  with: {
    program: {
      columns: { slug: true, name: true },
      with: { institution: { columns: { slug: true, name: true } } },
    },
  },
} as const;

type CurriculumInCatalog = {
  effectiveYear: number;
  program: {
    slug: string;
    name: string;
    institution: { slug: string; name: string };
  };
};

const describeCurriculum = ({
  effectiveYear,
  program,
}: CurriculumInCatalog) => ({
  path: toCurriculumPath(program.institution, program, effectiveYear),
  programName: program.name,
  institutionName: program.institution.name,
  effectiveYear,
});

export async function listOwnProposals(db: Database, authorId: string) {
  const proposals = await db.query.proposal.findMany({
    columns: { id: true, title: true, status: true, createdAt: true },
    where: { authorId },
    with: { curriculum: CURRICULUM_IN_CATALOG },
    orderBy: { createdAt: "desc" },
  });
  return proposals.map(({ curriculum, ...fields }) => ({
    ...fields,
    ...describeCurriculum(curriculum),
  }));
}

export async function getOwnProposal(
  db: Database,
  { proposalId, authorId }: { proposalId: string; authorId: string },
) {
  const found = await db.query.proposal.findFirst({
    columns: {
      id: true,
      title: true,
      description: true,
      status: true,
      createdAt: true,
      content: true,
    },
    where: { id: proposalId, authorId },
    with: {
      curriculum: CURRICULUM_IN_CATALOG,
      baseRevision: { columns: { content: true } },
    },
  });
  if (!found) return null;
  const { curriculum, baseRevision, content, ...fields } = found;
  return {
    ...fields,
    ...describeCurriculum(curriculum),
    base: readRevisionContent(baseRevision.content),
    proposed: readRevisionContent(content),
  };
}
