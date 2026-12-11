import { and, count, eq, gt, type SQL } from "drizzle-orm";
import { exportFile } from "@/curriculum/export";
import { readRevisionContent } from "@/curriculum/import";
import { mergeCurriculums } from "@/curriculum/revisions";
import type { Database } from "@/server/db/database";
import { toCurriculumPath } from "@/server/db/queries/catalog";
import { refuse } from "@/server/db/refusal";
import {
  curriculum,
  proposal,
  proposalReview,
  revision,
} from "@/server/db/schema";
import type { Draft } from "@/types/builder";
import type { ContributionResult } from "@/types/contributions";
import type { Curriculum } from "@/types/curriculum";
import { hashContent } from "@/utils/content-hash";

const DAILY_PROPOSALS = 20;
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_PROPOSAL_TITLE = "Cambios a la malla";
const NO_CHANGES = "Tu malla no tiene cambios respecto de la publicada.";

export type Contribution = {
  authorId: string;
  acceptLicense: boolean;
  file: string;
  title: string;
  description: string;
};

type LockedCurriculum = Pick<
  typeof curriculum.$inferSelect,
  "id" | "status" | "currentRevisionId"
>;

type CatalogDetails = {
  programName: string;
  institutionName: string;
  effectiveYear: number;
};

type Membership = { curriculumId: string; userId: string };

type Submission = {
  target: LockedCurriculum;
  baseRevisionId: string | null;
  draft: Draft;
  contribution: Contribution;
};

type ProposalRevision = Omit<Submission, "baseRevisionId"> & {
  proposalId: string;
  baseRevisionId: string;
};

type StoredRevision = { id: string; content: unknown; contentHash: string };

export const dayAgo = () => new Date(Date.now() - DAY_MS);

export function toMessage(
  { title, description }: Pick<Contribution, "title" | "description">,
  fallback: string,
) {
  const message = title || fallback;
  return description ? `${message}\n\n${description}` : message;
}

export function nameAfterCatalog(
  uploaded: Curriculum,
  { programName, institutionName, effectiveYear }: CatalogDetails,
): Curriculum {
  return {
    ...uploaded,
    programName,
    institution: institutionName,
    effectiveYear,
  };
}

export function toRevisionContent(draft: Draft, curriculum: Curriculum) {
  const file = exportFile({ ...draft, curriculum });
  return {
    content: JSON.parse(file) as unknown,
    contentHash: hashContent(file),
  };
}

export async function lockCurriculum(
  db: Database,
  where: SQL | undefined,
): Promise<LockedCurriculum | undefined> {
  const [locked] = await db
    .select({
      id: curriculum.id,
      status: curriculum.status,
      currentRevisionId: curriculum.currentRevisionId,
    })
    .from(curriculum)
    .where(where)
    .for("update");
  return locked;
}

export async function findCatalogDetails(db: Database, curriculumId: string) {
  const found = await db.query.curriculum.findFirst({
    columns: { effectiveYear: true },
    where: { id: curriculumId },
    with: { program: { with: { institution: true } } },
  });
  if (!found) throw new Error(`Curriculum ${curriculumId} was not found`);
  const { program, effectiveYear } = found;
  return {
    path: toCurriculumPath(program.institution, program, effectiveYear),
    details: {
      programName: program.name,
      institutionName: program.institution.name,
      effectiveYear,
    },
  };
}

export async function insertRevision(
  db: Database,
  values: typeof revision.$inferInsert,
) {
  const [inserted] = await db
    .insert(revision)
    .values(values)
    .returning({ id: revision.id });
  if (!inserted) throw new Error("The revision was not saved");
  await db
    .update(curriculum)
    .set({ currentRevisionId: inserted.id })
    .where(eq(curriculum.id, values.curriculumId));
  return inserted.id;
}

export async function isMaintainer(db: Database, membership: Membership) {
  const found = await db.query.maintainer.findFirst({ where: membership });
  return Boolean(found);
}

async function countProposedToday(db: Database, authorId: string) {
  const [row] = await db
    .select({ value: count() })
    .from(proposal)
    .where(
      and(eq(proposal.authorId, authorId), gt(proposal.createdAt, dayAgo())),
    );
  return row?.value ?? 0;
}

async function findRevisions(
  db: Database,
  { target, baseRevisionId }: Submission,
) {
  if (target.status === "archived")
    refuse("Esta malla fue archivada y ya no recibe cambios.");
  if (!target.currentRevisionId)
    throw new Error(`Curriculum ${target.id} has no current revision`);
  const columns = { id: true, content: true, contentHash: true } as const;
  const current = await db.query.revision.findFirst({
    columns,
    where: { id: target.currentRevisionId },
  });
  if (!current) throw new Error(`Curriculum ${target.id} lost its revision`);
  const base =
    baseRevisionId === null || baseRevisionId === current.id
      ? current
      : await db.query.revision.findFirst({
          columns,
          where: { id: baseRevisionId, curriculumId: target.id },
        });
  if (!base) refuse("La versión que editaste no es de esta malla.");
  return { base, current };
}

async function openProposal(
  db: Database,
  { target, contribution }: Submission,
  base: StoredRevision,
  uploaded: ReturnType<typeof toRevisionContent>,
): Promise<ContributionResult> {
  const { authorId } = contribution;
  if ((await countProposedToday(db, authorId)) >= DAILY_PROPOSALS)
    refuse(
      `Puedes enviar hasta ${DAILY_PROPOSALS} propuestas por día. Vuelve a intentarlo mañana.`,
    );
  const duplicate = await db.query.proposal.findFirst({
    columns: { id: true },
    where: {
      curriculumId: target.id,
      authorId,
      status: "open",
      contentHash: uploaded.contentHash,
    },
  });
  if (duplicate)
    refuse("Ya enviaste una propuesta abierta con estos mismos cambios.");
  const [inserted] = await db
    .insert(proposal)
    .values({
      curriculumId: target.id,
      baseRevisionId: base.id,
      authorId,
      title: contribution.title || DEFAULT_PROPOSAL_TITLE,
      description: contribution.description,
      ...uploaded,
    })
    .returning({ id: proposal.id });
  if (!inserted) throw new Error("The proposal was not saved");
  return { ok: true, outcome: "proposed", proposalId: inserted.id };
}

function mergeWithCurrent(
  draft: Draft,
  uploaded: Curriculum,
  base: StoredRevision,
  current: StoredRevision,
) {
  const merged = mergeCurriculums({
    base: readRevisionContent(base.content),
    ours: uploaded,
    theirs: readRevisionContent(current.content),
  });
  if (!merged.ok)
    refuse(
      "La malla cambió mientras la editabas y tus cambios chocan con los nuevos. Ábrela de nuevo desde el catálogo y repite tus cambios.",
    );
  const content = toRevisionContent(draft, merged.curriculum);
  if (content.contentHash === current.contentHash) refuse(NO_CHANGES);
  return content;
}

export async function submitToCurriculum(
  db: Database,
  submission: Submission,
): Promise<ContributionResult> {
  const { target, draft, contribution } = submission;
  const { base, current } = await findRevisions(db, submission);
  const catalog = await findCatalogDetails(db, target.id);
  const uploaded = nameAfterCatalog(draft.curriculum, catalog.details);
  const uploadedContent = toRevisionContent(draft, uploaded);
  if (
    uploadedContent.contentHash === base.contentHash ||
    uploadedContent.contentHash === current.contentHash
  )
    refuse(NO_CHANGES);

  const { authorId } = contribution;
  if (!(await isMaintainer(db, { curriculumId: target.id, userId: authorId })))
    return openProposal(db, submission, base, uploadedContent);

  const revised =
    base.id === current.id
      ? uploadedContent
      : mergeWithCurrent(draft, uploaded, base, current);
  await insertRevision(db, {
    curriculumId: target.id,
    parentRevisionId: current.id,
    ...revised,
    authorId,
    message: toMessage(contribution, "Actualizada desde el constructor"),
  });
  return { ok: true, outcome: "revised", path: catalog.path };
}

export async function reviseProposal(
  db: Database,
  { target, proposalId, baseRevisionId, draft, contribution }: ProposalRevision,
): Promise<ContributionResult> {
  const [locked] = await db
    .select({ title: proposal.title, description: proposal.description })
    .from(proposal)
    .where(
      and(
        eq(proposal.id, proposalId),
        eq(proposal.curriculumId, target.id),
        eq(proposal.authorId, contribution.authorId),
        eq(proposal.status, "open"),
      ),
    )
    .for("update");
  if (!locked) refuse("Solo puedes actualizar tus propuestas abiertas.");
  const { base } = await findRevisions(db, {
    target,
    baseRevisionId,
    draft,
    contribution,
  });
  const catalog = await findCatalogDetails(db, target.id);
  const uploaded = toRevisionContent(
    draft,
    nameAfterCatalog(draft.curriculum, catalog.details),
  );
  if (uploaded.contentHash === base.contentHash) refuse(NO_CHANGES);
  await db
    .update(proposal)
    .set({
      baseRevisionId: base.id,
      ...uploaded,
      title: contribution.title || locked.title,
      description: contribution.description || locked.description,
      updatedAt: new Date(),
    })
    .where(eq(proposal.id, proposalId));
  await db
    .delete(proposalReview)
    .where(eq(proposalReview.proposalId, proposalId));
  return { ok: true, outcome: "updated", proposalId };
}
