import { importFile } from "@/curriculum/import";
import type { Database } from "@/server/db/database";
import type { Curriculum } from "@/types/curriculum";

const PLACE = {
  columns: { effectiveYear: true },
  with: {
    program: {
      columns: { slug: true, name: true },
      with: { institution: { columns: { slug: true, name: true } } },
    },
  },
} as const;

type Place = {
  effectiveYear: number;
  program: {
    slug: string;
    name: string;
    institution: { slug: string; name: string };
  };
};

const toPlace = ({ effectiveYear, program }: Place) => ({
  path: `${program.institution.slug}/${program.slug}/${effectiveYear}`,
  programName: program.name,
  institutionName: program.institution.name,
  effectiveYear,
});

function readCurriculum(content: unknown): Curriculum {
  const imported = importFile(JSON.stringify(content));
  if (!imported.ok)
    throw new Error(`A stored curriculum is invalid: ${imported.reason}`);
  return imported.draft.curriculum;
}

export async function listOwnProposals(db: Database, authorId: string) {
  const proposals = await db.query.proposal.findMany({
    columns: { id: true, title: true, status: true, createdAt: true },
    where: { authorId },
    with: { curriculum: PLACE },
    orderBy: { createdAt: "desc" },
  });
  return proposals.map(({ curriculum, ...fields }) => ({
    ...fields,
    ...toPlace(curriculum),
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
      curriculum: PLACE,
      baseRevision: { columns: { content: true } },
    },
  });
  if (!found) return null;
  const { curriculum, baseRevision, content, ...fields } = found;
  return {
    ...fields,
    ...toPlace(curriculum),
    base: readCurriculum(baseRevision.content),
    proposed: readCurriculum(content),
  };
}
