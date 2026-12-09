import { and, count, eq, gt, isNull, type SQL } from "drizzle-orm";
import { exportFile } from "@/curriculum/export";
import { importFile } from "@/curriculum/import";
import { mergeCurriculums } from "@/curriculum/revisions";
import type { Database } from "@/server/db/database";
import { hashContent } from "@/server/db/queries/curriculums";
import {
  findInstitutionInCatalog,
  findProgramInCatalog,
  insertInstitution,
  insertProgram,
} from "@/server/db/queries/institutions";
import {
  curriculum,
  maintainer,
  proposal,
  revision,
  user,
} from "@/server/db/schema";
import type { Draft } from "@/types/builder";
import type {
  ContributionResult,
  InstitutionChoice,
  NewInstitution,
  NewProgram,
  ProgramChoice,
} from "@/types/contributions";
import type { Curriculum } from "@/types/curriculum";

const DAILY_PUBLICATIONS = 3;
const DAILY_PROPOSALS = 20;
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_PROPOSAL_TITLE = "Cambios a la malla";

type Contribution = {
  authorId: string;
  acceptLicense: boolean;
  file: string;
  title: string;
  description: string;
};

type Failure = { ok: false; reason: string };

const fail = (reason: string): Failure => ({ ok: false, reason });

const dayAgo = () => new Date(Date.now() - DAY_MS);

function readDraft(file: string) {
  const imported = importFile(file);
  if (!imported.ok) return fail(imported.reason);
  return imported;
}

function readContent(content: unknown): Curriculum {
  const imported = importFile(JSON.stringify(content));
  if (!imported.ok)
    throw new Error(`A stored curriculum is invalid: ${imported.reason}`);
  return imported.draft.curriculum;
}

function toRevisionContent(draft: Draft, curriculum: Curriculum) {
  const file = exportFile({ ...draft, curriculum });
  return {
    content: JSON.parse(file) as unknown,
    contentHash: hashContent(file),
  };
}

function toMessage({ title, description }: Contribution, fallback: string) {
  const message = title || fallback;
  return description ? `${message}\n\n${description}` : message;
}

async function findContributor(
  db: Database,
  { authorId, acceptLicense }: Contribution,
) {
  const found = await db.query.user.findFirst({
    columns: { isAdmin: true, contentLicenseAcceptedAt: true },
    where: { id: authorId },
  });
  if (!found) return fail("Tu cuenta no existe. Vuelve a iniciar sesión.");
  if (found.contentLicenseAcceptedAt === null && !acceptLicense)
    return fail(
      "Acepta la licencia CC BY-SA 4.0 para publicar tu primera contribución.",
    );
  return { ok: true as const, isAdmin: found.isAdmin };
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

async function countProposedToday(db: Database, authorId: string) {
  const [row] = await db
    .select({ value: count() })
    .from(proposal)
    .where(
      and(eq(proposal.authorId, authorId), gt(proposal.createdAt, dayAgo())),
    );
  return row?.value ?? 0;
}

async function lockCurriculum(db: Database, where: SQL | undefined) {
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

async function findCurriculumPlace(db: Database, curriculumId: string) {
  const found = await db.query.curriculum.findFirst({
    columns: { effectiveYear: true },
    where: { id: curriculumId },
    with: { program: { with: { institution: true } } },
  });
  if (!found) throw new Error(`Curriculum ${curriculumId} was not found`);
  const { program, effectiveYear } = found;
  return {
    path: `${program.institution.slug}/${program.slug}/${effectiveYear}`,
    names: {
      programName: program.name,
      institution: program.institution.name,
      effectiveYear,
    },
  };
}

async function insertRevision(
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
}

async function canMaintain(
  db: Database,
  {
    isAdmin,
    curriculumId,
    userId,
  }: {
    isAdmin: boolean;
    curriculumId: string;
    userId: string;
  },
) {
  if (isAdmin) return true;
  const found = await db.query.maintainer.findFirst({
    where: { curriculumId, userId },
  });
  return Boolean(found);
}

async function submitToCurriculum(
  db: Database,
  {
    target,
    baseRevisionId,
    draft,
    contribution,
    isAdmin,
  }: {
    target: NonNullable<Awaited<ReturnType<typeof lockCurriculum>>>;
    baseRevisionId: string | null;
    draft: Draft;
    contribution: Contribution;
    isAdmin: boolean;
  },
): Promise<ContributionResult> {
  if (target.status === "archived")
    return fail("Esta malla fue archivada y ya no recibe cambios.");
  if (!target.currentRevisionId)
    throw new Error(`Curriculum ${target.id} has no current revision`);
  const revisionColumns = {
    id: true,
    content: true,
    contentHash: true,
  } as const;
  const current = await db.query.revision.findFirst({
    columns: revisionColumns,
    where: { id: target.currentRevisionId },
  });
  const base =
    baseRevisionId === null || baseRevisionId === current?.id
      ? current
      : await db.query.revision.findFirst({
          columns: revisionColumns,
          where: { id: baseRevisionId, curriculumId: target.id },
        });
  if (!current) throw new Error(`Curriculum ${target.id} lost its revision`);
  if (!base) return fail("La versión que editaste no es de esta malla.");

  const place = await findCurriculumPlace(db, target.id);
  const uploaded = { ...draft.curriculum, ...place.names };
  let { content, contentHash } = toRevisionContent(draft, uploaded);
  const noChanges = fail("Tu malla no tiene cambios respecto de la publicada.");
  if (contentHash === base.contentHash || contentHash === current.contentHash)
    return noChanges;

  const { authorId } = contribution;
  if (
    !(await canMaintain(db, {
      isAdmin,
      curriculumId: target.id,
      userId: authorId,
    }))
  ) {
    if ((await countProposedToday(db, authorId)) >= DAILY_PROPOSALS)
      return fail(
        `Puedes enviar hasta ${DAILY_PROPOSALS} propuestas por día. Vuelve a intentarlo mañana.`,
      );
    const [inserted] = await db
      .insert(proposal)
      .values({
        curriculumId: target.id,
        baseRevisionId: base.id,
        authorId,
        title: contribution.title || DEFAULT_PROPOSAL_TITLE,
        description: contribution.description,
        content,
        contentHash,
      })
      .returning({ id: proposal.id });
    if (!inserted) throw new Error("The proposal was not saved");
    return { ok: true, outcome: "proposed", proposalId: inserted.id };
  }

  if (base.id !== current.id) {
    const merged = mergeCurriculums({
      base: readContent(base.content),
      ours: uploaded,
      theirs: readContent(current.content),
    });
    if (!merged.ok)
      return fail(
        "La malla cambió mientras la editabas y tus cambios chocan con los nuevos. Ábrela de nuevo desde el catálogo y repite tus cambios.",
      );
    ({ content, contentHash } = toRevisionContent(draft, merged.curriculum));
    if (contentHash === current.contentHash) return noChanges;
  }
  await insertRevision(db, {
    curriculumId: target.id,
    parentRevisionId: current.id,
    content,
    contentHash,
    authorId,
    message: toMessage(contribution, "Actualizada desde el constructor"),
  });
  return { ok: true, outcome: "revised", path: place.path };
}

type Place =
  | { institutionId: string; programId: string }
  | { institutionId: string; newProgram: NewProgram }
  | { newInstitution: NewInstitution; newProgram: NewProgram };

async function resolvePlace(
  db: Database,
  institution: InstitutionChoice,
  program: ProgramChoice,
): Promise<Place | Failure> {
  if (!("id" in institution)) {
    const existing = await findInstitutionInCatalog(db, institution);
    if (existing)
      return fail(
        `«${existing.name}» ya está en el catálogo. Elígela de la lista.`,
      );
    if ("id" in program)
      return fail("Elige un programa de la institución que elegiste.");
    return { newInstitution: institution, newProgram: program };
  }
  const institutionId = institution.id;
  if ("id" in program) {
    const found = await db.query.program.findFirst({
      columns: { id: true },
      where: { id: program.id, institutionId },
    });
    if (!found)
      return fail("El programa no es de la institución que elegiste.");
    return { institutionId, programId: found.id };
  }
  const found = await db.query.institution.findFirst({
    columns: { id: true },
    where: { id: institutionId },
  });
  if (!found) return fail("La institución no está en el catálogo.");
  const existing = await findProgramInCatalog(db, institutionId, program.name);
  if (existing)
    return fail(
      `«${existing.name}» ya está en el catálogo. Elígelo de la lista.`,
    );
  return { institutionId, newProgram: program };
}

async function createProgram(db: Database, place: Place) {
  if ("programId" in place) return place.programId;
  const institutionId =
    "institutionId" in place
      ? place.institutionId
      : await insertInstitution(db, place.newInstitution);
  return insertProgram(db, institutionId, place.newProgram);
}

export async function publishCurriculum(
  db: Database,
  input: Contribution & {
    institution: InstitutionChoice;
    program: ProgramChoice;
  },
): Promise<ContributionResult> {
  const read = readDraft(input.file);
  if (!read.ok) return read;
  const { draft } = read;
  const { effectiveYear } = draft.curriculum;
  if (effectiveYear === null) return fail("Tu malla no tiene año de vigencia.");

  return db.transaction(async (tx) => {
    const contributor = await findContributor(tx, input);
    if (!contributor.ok) return contributor;
    const place = await resolvePlace(tx, input.institution, input.program);
    if ("ok" in place) return place;
    const whereYear = (programId: string) =>
      and(
        eq(curriculum.programId, programId),
        eq(curriculum.effectiveYear, effectiveYear),
      );

    let target =
      "programId" in place
        ? await lockCurriculum(tx, whereYear(place.programId))
        : undefined;
    if (!target) {
      if ((await countPublishedToday(tx, input.authorId)) >= DAILY_PUBLICATIONS)
        return fail(
          `Puedes publicar hasta ${DAILY_PUBLICATIONS} mallas por día. Vuelve a intentarlo mañana.`,
        );
      const programId = await createProgram(tx, place);
      const [created] = await tx
        .insert(curriculum)
        .values({ programId, effectiveYear })
        .onConflictDoNothing()
        .returning({ id: curriculum.id });
      if (created) {
        const published = await findCurriculumPlace(tx, created.id);
        await insertRevision(tx, {
          curriculumId: created.id,
          ...toRevisionContent(draft, {
            ...draft.curriculum,
            ...published.names,
          }),
          authorId: input.authorId,
          message: toMessage(input, "Publicada desde el constructor"),
        });
        await tx
          .insert(maintainer)
          .values({ curriculumId: created.id, userId: input.authorId });
        await recordLicense(tx, input.authorId);
        return { ok: true, outcome: "published", path: published.path };
      }
      target = await lockCurriculum(tx, whereYear(programId));
      if (!target) throw new Error("The curriculum was not saved");
    }

    const result = await submitToCurriculum(tx, {
      target,
      baseRevisionId: null,
      draft,
      contribution: input,
      isAdmin: contributor.isAdmin,
    });
    if (result.ok) await recordLicense(tx, input.authorId);
    return result;
  });
}

export async function proposeChanges(
  db: Database,
  input: Contribution & { curriculumId: string; baseRevisionId: string },
): Promise<ContributionResult> {
  const read = readDraft(input.file);
  if (!read.ok) return read;

  return db.transaction(async (tx) => {
    const contributor = await findContributor(tx, input);
    if (!contributor.ok) return contributor;
    const target = await lockCurriculum(
      tx,
      eq(curriculum.id, input.curriculumId),
    );
    if (!target) return fail("Esta malla no está en el catálogo.");
    const result = await submitToCurriculum(tx, {
      target,
      baseRevisionId: input.baseRevisionId,
      draft: read.draft,
      contribution: input,
      isAdmin: contributor.isAdmin,
    });
    if (result.ok) await recordLicense(tx, input.authorId);
    return result;
  });
}
