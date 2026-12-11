import { exportFile } from "@/curriculum/export";
import {
  importFile,
  readRevisionContent,
  readRevisionDraft,
} from "@/curriculum/import";
import type { Database } from "@/server/db/database";
import { toCurriculumPath } from "@/server/db/queries/catalog";
import { findLastAnswer } from "@/server/db/queries/reviews";
import {
  communityApprovalDate,
  countsTowardCommunityApproval,
  planMerge,
} from "@/server/proposal-rules";
import type { CatalogRevision } from "@/types/builder";

export const CURRICULUM_IN_CATALOG = {
  columns: { id: true, effectiveYear: true, status: true },
  with: {
    program: {
      columns: { slug: true, name: true },
      with: { institution: { columns: { slug: true, name: true } } },
    },
  },
} as const;

export const PERSON = {
  columns: { id: true, username: true, image: true },
} as const;

type CurriculumInCatalog = {
  id: string;
  effectiveYear: number;
  program: {
    slug: string;
    name: string;
    institution: { slug: string; name: string };
  };
};

export const describeCurriculum = ({
  id,
  effectiveYear,
  program,
}: CurriculumInCatalog) => ({
  curriculumId: id,
  path: toCurriculumPath(program.institution, program, effectiveYear),
  programName: program.name,
  institutionName: program.institution.name,
  effectiveYear,
});

const LISTED_PROPOSAL = {
  columns: {
    id: true,
    title: true,
    status: true,
    createdAt: true,
    updatedAt: true,
  },
  with: { curriculum: CURRICULUM_IN_CATALOG, author: PERSON },
  orderBy: { updatedAt: "desc" },
} as const;

type ListedProposal = {
  curriculum: CurriculumInCatalog;
  author: { id: string; username: string; image: string | null };
};

const toListed = <T extends ListedProposal>({ curriculum, ...fields }: T) => ({
  ...fields,
  ...describeCurriculum(curriculum),
});

export async function listOwnProposals(db: Database, authorId: string) {
  const proposals = await db.query.proposal.findMany({
    ...LISTED_PROPOSAL,
    where: { authorId },
  });
  return proposals.map(toListed);
}

export async function listCurriculumProposals(
  db: Database,
  curriculumId: string,
) {
  const proposals = await db.query.proposal.findMany({
    ...LISTED_PROPOSAL,
    where: { curriculumId },
  });
  return proposals.map(toListed);
}

function findMergeState(
  { baseRevision, content }: { baseRevision: StoredRevision; content: unknown },
  current: StoredRevision,
) {
  const plan = planMerge({
    baseRevisionId: baseRevision.id,
    currentRevisionId: current.id,
    base: readRevisionContent(baseRevision.content),
    proposed: readRevisionContent(content),
    current: readRevisionContent(current.content),
  });
  if (plan.ok) return { state: "mergeable" as const };
  if (plan.reason === "invalid")
    return { state: "invalid" as const, message: plan.message };
  return {
    state: "conflicts" as const,
    conflicts: plan.conflicts,
    current: readRevisionContent(current.content),
  };
}

type StoredRevision = { id: string; content: unknown };

export async function getProposal(db: Database, proposalId: string, now: Date) {
  const found = await db.query.proposal.findFirst({
    where: { id: proposalId },
    with: {
      curriculum: {
        ...CURRICULUM_IN_CATALOG,
        with: {
          ...CURRICULUM_IN_CATALOG.with,
          currentRevision: { columns: { id: true, content: true } },
        },
      },
      baseRevision: { columns: { id: true, content: true } },
      author: PERSON,
      resolvedBy: PERSON,
      reviews: {
        columns: { verdict: true, createdAt: true },
        with: {
          reviewer: {
            columns: { id: true, username: true, image: true, createdAt: true },
            with: {
              proposals: {
                columns: { id: true },
                where: { status: "merged" },
                limit: 1,
              },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
      comments: {
        columns: { id: true, body: true, createdAt: true },
        with: { author: PERSON },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!found) return null;
  const { curriculum, baseRevision, content, reviews, ...fields } = found;
  const current = curriculum.currentRevision;
  if (!current) throw new Error(`Curriculum ${curriculum.id} has no revision`);
  return {
    id: fields.id,
    title: fields.title,
    description: fields.description,
    status: fields.status,
    createdAt: fields.createdAt,
    updatedAt: fields.updatedAt,
    resolvedAt: fields.resolvedAt,
    mergedRevisionId: fields.mergedRevisionId,
    author: fields.author,
    resolvedBy: fields.resolvedBy,
    comments: fields.comments,
    ...describeCurriculum(curriculum),
    isArchived: curriculum.status === "archived",
    base: readRevisionContent(baseRevision.content),
    proposed: readRevisionContent(content),
    merge:
      fields.status === "open"
        ? findMergeState({ baseRevision, content }, current)
        : null,
    communityApprovalAt: communityApprovalDate({
      updatedAt: fields.updatedAt,
      answeredAt: await findLastAnswer(db, proposalId),
    }),
    reviews: reviews.map(({ verdict, createdAt, reviewer }) => {
      const { proposals, createdAt: joinedAt, ...person } = reviewer;
      const review = {
        verdict,
        reviewer: {
          id: person.id,
          createdAt: joinedAt,
          hasMergedProposal: proposals.length > 0,
        },
      };
      return {
        verdict,
        createdAt,
        reviewer: person,
        counts: countsTowardCommunityApproval(review, fields.author.id, now),
      };
    }),
  };
}

function toStartFile(
  proposed: ReturnType<typeof readRevisionDraft>,
  candidates: ReturnType<typeof readRevisionContent>[],
) {
  for (const curriculum of candidates) {
    const file = exportFile({ ...proposed, curriculum });
    if (importFile(file).ok) return file;
  }
  return null;
}

export async function findProposalStart(
  db: Database,
  { proposalId, authorId }: { proposalId: string; authorId: string },
): Promise<CatalogRevision | null> {
  const found = await db.query.proposal.findFirst({
    columns: { content: true, status: true },
    where: { id: proposalId, authorId },
    with: {
      baseRevision: { columns: { id: true, content: true } },
      curriculum: {
        ...CURRICULUM_IN_CATALOG,
        with: {
          ...CURRICULUM_IN_CATALOG.with,
          currentRevision: { columns: { id: true, content: true } },
        },
      },
    },
  });
  const current = found?.curriculum.currentRevision;
  if (!found || !current || found.status !== "open") return null;
  if (found.curriculum.status === "archived") return null;
  const proposed = readRevisionDraft(found.content);
  const currentCurriculum = readRevisionContent(current.content);
  const plan = planMerge({
    baseRevisionId: found.baseRevision.id,
    currentRevisionId: current.id,
    base: readRevisionContent(found.baseRevision.content),
    proposed: proposed.curriculum,
    current: currentCurriculum,
  });
  const file = toStartFile(proposed, [
    ...(plan.ok ? [plan.curriculum] : []),
    ...(!plan.ok && plan.reason === "conflicts" ? [plan.oursOnConflict] : []),
    currentCurriculum,
  ]);
  if (!file) throw new Error(`Curriculum ${found.curriculum.id} is invalid`);
  const { curriculumId, path } = describeCurriculum(found.curriculum);
  return { curriculumId, revisionId: current.id, path, proposalId, file };
}
