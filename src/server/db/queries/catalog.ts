import { importFile } from "@/curriculum/import";
import type { Database } from "@/server/db/database";
import type {
  CatalogInstitution,
  Curriculum,
  Program,
} from "@/types/curriculum";

export type ProgramParams = {
  institutionAcronym: string;
  programSlug: string;
};

export type CurriculumParams = ProgramParams & {
  effectiveYear: string;
};

const OTHER_PROGRAMS_DEPARTMENT = "Otros programas";

const PUBLISHED_YEARS = {
  columns: { effectiveYear: true },
  where: {
    status: "published",
    currentRevisionId: { isNotNull: true },
  },
  orderBy: { effectiveYear: "desc" },
} as const;

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, "es");

const toProgramPath = (
  institution: { slug: string },
  program: { slug: string },
) => `${institution.slug}/${program.slug}`;

export const toCurriculumPath = (
  institution: { slug: string },
  program: { slug: string },
  effectiveYear: number,
) => `${toProgramPath(institution, program)}/${effectiveYear}`;

async function findPublishedPrograms(db: Database) {
  const programs = await db.query.program.findMany({
    with: { institution: true, curriculums: PUBLISHED_YEARS },
  });
  return programs.filter((program) => program.curriculums.length > 0);
}

export async function getCatalog(db: Database): Promise<CatalogInstitution[]> {
  const institutions = new Map<string, CatalogInstitution>();

  for (const program of await findPublishedPrograms(db)) {
    const { institution } = program;
    const catalogInstitution = institutions.get(institution.id) ?? {
      name: institution.name,
      acronym: institution.acronym || institution.name,
      departments: [],
    };
    institutions.set(institution.id, catalogInstitution);

    const departmentName =
      program.metadata.department?.name ?? OTHER_PROGRAMS_DEPARTMENT;
    let department = catalogInstitution.departments.find(
      ({ name }) => name === departmentName,
    );
    if (!department) {
      department = { name: departmentName, programs: [] };
      catalogInstitution.departments.push(department);
    }
    department.programs.push({
      name: program.name,
      path: toProgramPath(institution, program),
      effectiveYears: program.curriculums.map((c) => c.effectiveYear),
    });
  }

  return [...institutions.values()].sort(byName).map((institution) => ({
    ...institution,
    departments: institution.departments.sort(byName).map((department) => ({
      ...department,
      programs: department.programs.sort(byName),
    })),
  }));
}

export async function getProgramParams(db: Database): Promise<ProgramParams[]> {
  return (await findPublishedPrograms(db)).map((program) => ({
    institutionAcronym: program.institution.slug,
    programSlug: program.slug,
  }));
}

export async function getCurriculumParams(
  db: Database,
): Promise<CurriculumParams[]> {
  return (await findPublishedPrograms(db)).flatMap((program) =>
    program.curriculums.map(({ effectiveYear }) => ({
      institutionAcronym: program.institution.slug,
      programSlug: program.slug,
      effectiveYear: String(effectiveYear),
    })),
  );
}

function findProgram(
  db: Database,
  { institutionAcronym, programSlug }: ProgramParams,
) {
  return db.query.program.findFirst({
    where: { slug: programSlug, institution: { slug: institutionAcronym } },
    with: { institution: true, curriculums: PUBLISHED_YEARS },
  });
}

export async function findProgramByParams(
  db: Database,
  { institutionAcronym, programSlug }: ProgramParams,
) {
  const found = await db.query.program.findFirst({
    columns: { id: true, name: true },
    where: { slug: programSlug, institution: { slug: institutionAcronym } },
  });
  return found ?? null;
}

export async function getProgram(
  db: Database,
  params: ProgramParams,
): Promise<Program | null> {
  const program = await findProgram(db, params);
  if (!program || program.curriculums.length === 0) return null;
  return {
    name: program.name,
    path: toProgramPath(program.institution, program),
    institution: {
      name: program.institution.name,
      acronym: program.institution.acronym || program.institution.name,
    },
    schedule: program.metadata.schedule ?? null,
    effectiveYears: program.curriculums.map((c) => c.effectiveYear),
  };
}

export async function findCurrentRevision(db: Database, curriculumId: string) {
  const found = await db.query.curriculum.findFirst({
    columns: { id: true, effectiveYear: true },
    where: { id: curriculumId, status: "published" },
    with: {
      currentRevision: { columns: { id: true, content: true } },
      program: { columns: { slug: true }, with: { institution: true } },
    },
  });
  if (!found?.currentRevision) return null;
  return {
    curriculumId: found.id,
    revisionId: found.currentRevision.id,
    path: toCurriculumPath(
      found.program.institution,
      found.program,
      found.effectiveYear,
    ),
    file: JSON.stringify(found.currentRevision.content),
  };
}

export async function findCurriculumId(
  db: Database,
  { institutionAcronym, programSlug, effectiveYear }: CurriculumParams,
) {
  const found = await db.query.curriculum.findFirst({
    columns: { id: true },
    where: {
      effectiveYear: Number(effectiveYear),
      status: "published",
      program: { slug: programSlug, institution: { slug: institutionAcronym } },
    },
  });
  return found?.id ?? null;
}

export async function getCurrentRevisionFile(
  db: Database,
  { institutionAcronym, programSlug, effectiveYear }: CurriculumParams,
) {
  const found = await db.query.curriculum.findFirst({
    columns: {},
    where: {
      effectiveYear: Number(effectiveYear),
      status: "published",
      program: {
        slug: programSlug,
        institution: { slug: institutionAcronym },
      },
    },
    with: {
      currentRevision: { columns: { id: true, content: true } },
      revisions: {
        columns: { id: true },
        where: { parentRevisionId: { isNull: true } },
        orderBy: { createdAt: "asc" },
        limit: 1,
      },
    },
  });
  if (!found?.currentRevision) return null;
  return {
    revisionId: found.currentRevision.id,
    firstRevisionId: found.revisions[0]?.id ?? found.currentRevision.id,
    file: JSON.stringify(found.currentRevision.content),
  };
}

export async function getRevisionFile(db: Database, revisionId: string) {
  const found = await db.query.revision.findFirst({
    columns: { content: true },
    where: { id: revisionId },
  });
  return found ? JSON.stringify(found.content) : null;
}

export async function getCurriculum(
  db: Database,
  params: CurriculumParams,
): Promise<Curriculum | null> {
  const current = await getCurrentRevisionFile(db, params);
  if (current === null) return null;
  const result = importFile(current.file);
  if (!result.ok)
    throw new Error(
      `The current revision of ${params.institutionAcronym}/${params.programSlug}/${params.effectiveYear} is invalid: ${result.reason}`,
    );
  return result.draft.curriculum;
}
