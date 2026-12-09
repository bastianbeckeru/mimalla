import { importFile } from "@/curriculum/import";
import type { Database } from "@/server/db/database";
import type {
  CatalogInstitution,
  Curriculum,
  Program,
} from "@/types/curriculum";

type ProgramParams = {
  institutionAcronym: string;
  programSlug: string;
};

type CurriculumParams = ProgramParams & {
  effectiveYear: string;
};

const OTHER_PROGRAMS_DEPARTMENT = "Otros programas";

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, "es");

function findPublishedPrograms(db: Database) {
  return db.query.program.findMany({
    with: {
      institution: true,
      curriculums: {
        columns: { effectiveYear: true },
        where: { status: "published", currentRevisionId: { isNotNull: true } },
        orderBy: { effectiveYear: "desc" },
      },
    },
  });
}

export async function getCatalog(db: Database): Promise<CatalogInstitution[]> {
  const institutions = new Map<string, CatalogInstitution>();

  for (const program of await findPublishedPrograms(db)) {
    if (program.curriculums.length === 0) continue;
    const { institution } = program;
    const catalogInstitution = institutions.get(institution.id) ?? {
      name: institution.name,
      acronym: institution.acronym,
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
      path: `${institution.slug}/${program.slug}`,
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
  return (await findPublishedPrograms(db))
    .filter((program) => program.curriculums.length > 0)
    .map((program) => ({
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

export async function findProgramId(db: Database, programPath: string) {
  const [institutionAcronym = "", programSlug = ""] = programPath.split("/");
  const program = await findProgram(db, { institutionAcronym, programSlug });
  return program?.id ?? null;
}

async function findProgram(
  db: Database,
  { institutionAcronym, programSlug }: ProgramParams,
) {
  const institution = await db.query.institution.findFirst({
    columns: { id: true },
    where: { slug: institutionAcronym },
  });
  if (!institution) return null;
  return db.query.program.findFirst({
    where: { institutionId: institution.id, slug: programSlug },
    with: {
      institution: true,
      curriculums: {
        columns: { effectiveYear: true },
        where: { status: "published", currentRevisionId: { isNotNull: true } },
        orderBy: { effectiveYear: "desc" },
      },
    },
  });
}

export async function getProgram(
  db: Database,
  params: ProgramParams,
): Promise<Program | null> {
  const program = await findProgram(db, params);
  if (!program || program.curriculums.length === 0) return null;
  return {
    name: program.name,
    path: `${program.institution.slug}/${program.slug}`,
    institution: {
      name: program.institution.name,
      acronym: program.institution.acronym,
    },
    department: program.metadata.department ?? null,
    schedule: program.metadata.schedule ?? null,
    effectiveYears: program.curriculums.map((c) => c.effectiveYear),
  };
}

export async function getCurriculumFile(
  db: Database,
  params: CurriculumParams,
) {
  const program = await findProgram(db, params);
  if (!program) return null;
  const found = await db.query.curriculum.findFirst({
    columns: {},
    where: {
      programId: program.id,
      effectiveYear: Number(params.effectiveYear),
      status: "published",
    },
    with: { currentRevision: { columns: { content: true } } },
  });
  return found?.currentRevision
    ? JSON.stringify(found.currentRevision.content)
    : null;
}

export async function getCurriculum(
  db: Database,
  params: CurriculumParams,
): Promise<Curriculum | null> {
  const file = await getCurriculumFile(db, params);
  if (file === null) return null;
  const result = importFile(file);
  if (!result.ok)
    throw new Error(
      `The current revision of ${params.institutionAcronym}/${params.programSlug}/${params.effectiveYear} is invalid: ${result.reason}`,
    );
  return result.draft.curriculum;
}
