import { eq, like, or } from "drizzle-orm";
import type { Database } from "@/server/db/database";
import { refuse } from "@/server/db/refusal";
import { institution, program } from "@/server/db/schema";
import type {
  InstitutionChoice,
  InstitutionOption,
  NewInstitution,
  NewProgram,
  ProgramChoice,
  ProgramOption,
} from "@/types/contributions";
import { findSameInstitution, findSameProgram } from "@/utils/catalog-search";
import { slugify } from "@/utils/strings";

type ProgramTarget =
  | { institutionId: string; programId: string }
  | { institutionId: string; newProgram: NewProgram }
  | { newInstitution: NewInstitution; newProgram: NewProgram };

export async function listInstitutionOptions(
  db: Database,
): Promise<InstitutionOption[]> {
  return db.query.institution.findMany({
    columns: { id: true, name: true, acronym: true, country: true },
    orderBy: { name: "asc" },
  });
}

export async function listProgramOptions(
  db: Database,
  institutionId: string,
): Promise<ProgramOption[]> {
  const programs = await db.query.program.findMany({
    where: { institutionId },
    with: {
      curriculums: {
        columns: { id: true, effectiveYear: true },
        orderBy: { effectiveYear: "desc" },
      },
    },
    orderBy: { name: "asc" },
  });
  return programs.map((found) => ({
    id: found.id,
    name: found.name,
    department: found.metadata.department?.name ?? null,
    curriculums: found.curriculums,
  }));
}

async function refuseInstitutionInCatalog(
  db: Database,
  newInstitution: NewInstitution,
) {
  const sameCountry = await db.query.institution.findMany({
    columns: { name: true, acronym: true, country: true },
    where: { country: newInstitution.country },
  });
  const existing = findSameInstitution(sameCountry, newInstitution);
  if (existing)
    refuse(`«${existing.name}» ya está en el catálogo. Elígela de la lista.`);
}

async function refuseProgramInCatalog(
  db: Database,
  institutionId: string,
  newProgram: NewProgram,
) {
  const programs = await listProgramOptions(db, institutionId);
  const existing = findSameProgram(programs, newProgram);
  if (existing)
    refuse(`«${existing.name}» ya está en el catálogo. Elígelo de la lista.`);
}

export async function resolveProgramTarget(
  db: Database,
  chosenInstitution: InstitutionChoice,
  chosenProgram: ProgramChoice,
): Promise<ProgramTarget> {
  if (!("id" in chosenInstitution)) {
    await refuseInstitutionInCatalog(db, chosenInstitution);
    if ("id" in chosenProgram)
      refuse("Elige un programa de la institución que elegiste.");
    return { newInstitution: chosenInstitution, newProgram: chosenProgram };
  }
  const institutionId = chosenInstitution.id;
  if ("id" in chosenProgram) {
    const found = await db.query.program.findFirst({
      columns: { id: true },
      where: { id: chosenProgram.id, institutionId },
    });
    if (!found) refuse("El programa no es de la institución que elegiste.");
    return { institutionId, programId: found.id };
  }
  const found = await db.query.institution.findFirst({
    columns: { id: true },
    where: { id: institutionId },
  });
  if (!found) refuse("La institución no está en el catálogo.");
  await refuseProgramInCatalog(db, institutionId, chosenProgram);
  return { institutionId, newProgram: chosenProgram };
}

function pickSlug(candidates: string[], taken: Set<string>) {
  const available = candidates.find((candidate) => !taken.has(candidate));
  if (available) return available;
  const last = candidates.at(-1) ?? "";
  let suffix = 2;
  while (taken.has(`${last}-${suffix}`)) suffix++;
  return `${last}-${suffix}`;
}

async function insertInstitution(
  db: Database,
  { name, acronym, country }: NewInstitution,
) {
  const base = slugify(acronym || name) || "institution";
  const taken = await db
    .select({ slug: institution.slug })
    .from(institution)
    .where(or(eq(institution.slug, base), like(institution.slug, `${base}-%`)));
  const slug = pickSlug(
    [base, `${base}-${country.toLowerCase()}`],
    new Set(taken.map((row) => row.slug)),
  );
  const [inserted] = await db
    .insert(institution)
    .values({ slug, name, acronym, country })
    .returning({ id: institution.id });
  if (!inserted) throw new Error(`Institution ${slug} was not saved`);
  return inserted.id;
}

async function insertProgram(
  db: Database,
  institutionId: string,
  { name, department }: NewProgram,
) {
  const base = slugify(name) || "program";
  const siblings = await db
    .select({ slug: program.slug })
    .from(program)
    .where(eq(program.institutionId, institutionId));
  const slug = pickSlug([base], new Set(siblings.map((row) => row.slug)));
  const [inserted] = await db
    .insert(program)
    .values({
      institutionId,
      slug,
      name,
      metadata: department === "" ? {} : { department: { name: department } },
    })
    .returning({ id: program.id });
  if (!inserted) throw new Error(`Program ${slug} was not saved`);
  return inserted.id;
}

export async function createProgramTarget(db: Database, target: ProgramTarget) {
  if ("programId" in target) return target.programId;
  const institutionId =
    "institutionId" in target
      ? target.institutionId
      : await insertInstitution(db, target.newInstitution);
  return insertProgram(db, institutionId, target.newProgram);
}
