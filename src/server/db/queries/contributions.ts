import { and, count, eq, gt, isNull } from "drizzle-orm";
import { importFile } from "@/curriculum/import";
import type { Database } from "@/server/db/database";
import {
  createProgramTarget,
  resolveProgramTarget,
} from "@/server/db/queries/institutions";
import {
  type Contribution,
  dayAgo,
  findCatalogDetails,
  insertRevision,
  lockCurriculum,
  nameAfterCatalog,
  reviseProposal,
  submitToCurriculum,
  toMessage,
  toRevisionContent,
} from "@/server/db/queries/submissions";
import { Refusal, refuse } from "@/server/db/refusal";
import { curriculum, maintainer, revision, user } from "@/server/db/schema";
import type {
  ContributionResult,
  InstitutionChoice,
  ProgramChoice,
} from "@/types/contributions";

const DAILY_PUBLICATIONS = 3;
const UNIQUE_VIOLATION = "23505";

type Publication = Contribution & {
  institution: InstitutionChoice;
  program: ProgramChoice;
};

type ProposedChange = Contribution & {
  curriculumId: string;
  baseRevisionId: string;
};

type ProposalUpdate = Contribution & {
  proposalId: string;
  baseRevisionId: string;
};

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  if ("code" in error && error.code === UNIQUE_VIOLATION) return true;
  return "cause" in error && isUniqueViolation(error.cause);
}

async function runContribution(
  db: Database,
  work: (tx: Database) => Promise<ContributionResult>,
): Promise<ContributionResult> {
  try {
    return await db.transaction(work);
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, reason: error.message };
    if (isUniqueViolation(error))
      return {
        ok: false,
        reason:
          "Alguien acaba de agregar esa institución o ese programa al catálogo. Búscalo de nuevo y elígelo de la lista.",
      };
    throw error;
  }
}

function readDraft(file: string) {
  const imported = importFile(file);
  if (!imported.ok) refuse(imported.reason);
  return imported.draft;
}

async function lockContributor(
  db: Database,
  { authorId, acceptLicense }: Contribution,
) {
  const [found] = await db
    .select({ contentLicenseAcceptedAt: user.contentLicenseAcceptedAt })
    .from(user)
    .where(eq(user.id, authorId))
    .for("update");
  if (!found) refuse("Tu cuenta no existe. Vuelve a iniciar sesión.");
  if (found.contentLicenseAcceptedAt === null && !acceptLicense)
    refuse(
      "Acepta la licencia CC BY-SA 4.0 para publicar tu primera contribución.",
    );
}

async function recordLicense(db: Database, authorId: string) {
  await db
    .update(user)
    .set({ contentLicenseAcceptedAt: new Date() })
    .where(and(eq(user.id, authorId), isNull(user.contentLicenseAcceptedAt)));
}

async function countPublishedToday(db: Database, authorId: string) {
  const [row] = await db
    .select({ value: count() })
    .from(revision)
    .where(
      and(
        eq(revision.authorId, authorId),
        isNull(revision.parentRevisionId),
        gt(revision.createdAt, dayAgo()),
      ),
    );
  return row?.value ?? 0;
}

export async function publishCurriculum(
  db: Database,
  publication: Publication,
): Promise<ContributionResult> {
  return runContribution(db, async (tx) => {
    const draft = readDraft(publication.file);
    const { effectiveYear } = draft.curriculum;
    if (effectiveYear === null) refuse("Tu malla no tiene año de vigencia.");
    const { authorId } = publication;
    await lockContributor(tx, publication);
    const target = await resolveProgramTarget(
      tx,
      publication.institution,
      publication.program,
    );
    const whereYear = (programId: string) =>
      and(
        eq(curriculum.programId, programId),
        eq(curriculum.effectiveYear, effectiveYear),
      );

    let locked =
      "programId" in target
        ? await lockCurriculum(tx, whereYear(target.programId))
        : undefined;
    if (!locked) {
      if ((await countPublishedToday(tx, authorId)) >= DAILY_PUBLICATIONS)
        refuse(
          `Puedes publicar hasta ${DAILY_PUBLICATIONS} mallas por día. Vuelve a intentarlo mañana.`,
        );
      const programId = await createProgramTarget(tx, target);
      const [created] = await tx
        .insert(curriculum)
        .values({ programId, effectiveYear })
        .onConflictDoNothing()
        .returning({ id: curriculum.id });
      if (created) {
        const catalog = await findCatalogDetails(tx, created.id);
        await insertRevision(tx, {
          curriculumId: created.id,
          ...toRevisionContent(
            draft,
            nameAfterCatalog(draft.curriculum, catalog.details),
          ),
          authorId,
          message: toMessage(publication, "Publicada desde el constructor"),
        });
        await tx
          .insert(maintainer)
          .values({ curriculumId: created.id, userId: authorId });
        await recordLicense(tx, authorId);
        return { ok: true, outcome: "published", path: catalog.path };
      }
      locked = await lockCurriculum(tx, whereYear(programId));
      if (!locked) throw new Error("The curriculum was not saved");
    }

    const result = await submitToCurriculum(tx, {
      target: locked,
      baseRevisionId: null,
      draft,
      contribution: publication,
    });
    await recordLicense(tx, authorId);
    return result;
  });
}

export async function proposeChanges(
  db: Database,
  change: ProposedChange,
): Promise<ContributionResult> {
  return runContribution(db, async (tx) => {
    const draft = readDraft(change.file);
    await lockContributor(tx, change);
    const target = await lockCurriculum(
      tx,
      eq(curriculum.id, change.curriculumId),
    );
    if (!target) refuse("Esta malla no está en el catálogo.");
    const result = await submitToCurriculum(tx, {
      target,
      baseRevisionId: change.baseRevisionId,
      draft,
      contribution: change,
    });
    await recordLicense(tx, change.authorId);
    return result;
  });
}

export async function updateProposal(
  db: Database,
  update: ProposalUpdate,
): Promise<ContributionResult> {
  return runContribution(db, async (tx) => {
    const draft = readDraft(update.file);
    await lockContributor(tx, update);
    const found = await tx.query.proposal.findFirst({
      columns: { curriculumId: true },
      where: { id: update.proposalId },
    });
    if (!found) refuse("Esta propuesta no existe.");
    const target = await lockCurriculum(
      tx,
      eq(curriculum.id, found.curriculumId),
    );
    if (!target) throw new Error(`Curriculum ${found.curriculumId} vanished`);
    const result = await reviseProposal(tx, {
      target,
      proposalId: update.proposalId,
      baseRevisionId: update.baseRevisionId,
      draft,
      contribution: update,
    });
    await recordLicense(tx, update.authorId);
    return result;
  });
}
