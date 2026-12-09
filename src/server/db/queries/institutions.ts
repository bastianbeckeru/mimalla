import { eq, like, or } from "drizzle-orm";
import type { Database } from "@/server/db/database";
import { institution, program } from "@/server/db/schema";
import type {
  InstitutionOption,
  NewInstitution,
  NewProgram,
  ProgramOption,
} from "@/types/contributions";
import { isSameName } from "@/utils/catalog-search";
import { slugify } from "@/utils/strings";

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
        columns: { effectiveYear: true },
        orderBy: { effectiveYear: "desc" },
      },
    },
    orderBy: { name: "asc" },
  });
  return programs.map((found) => ({
    id: found.id,
    name: found.name,
    department: found.metadata.department?.name ?? null,
    effectiveYears: found.curriculums.map((c) => c.effectiveYear),
  }));
}

export async function findInstitutionInCatalog(
  db: Database,
  { name, acronym, country }: NewInstitution,
) {
  const sameCountry = await db.query.institution.findMany({
    columns: { name: true, acronym: true },
    where: { country },
  });
  return sameCountry.find(
    (existing) =>
      isSameName(existing.name, name) ||
      (acronym !== "" && isSameName(existing.acronym, acronym)),
  );
}

export async function findProgramInCatalog(
  db: Database,
  institutionId: string,
  name: string,
) {
  const programs = await db.query.program.findMany({
    columns: { name: true },
    where: { institutionId },
  });
  return programs.find((existing) => isSameName(existing.name, name));
}

function pickSlug(candidates: string[], taken: Set<string>) {
  const available = candidates.find((candidate) => !taken.has(candidate));
  if (available) return available;
  const last = candidates.at(-1) ?? "";
  let suffix = 2;
  while (taken.has(`${last}-${suffix}`)) suffix++;
  return `${last}-${suffix}`;
}

export async function insertInstitution(
  db: Database,
  { name, acronym, country }: NewInstitution,
) {
  const base = slugify(acronym || name) || "institucion";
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

export async function insertProgram(
  db: Database,
  institutionId: string,
  { name, department }: NewProgram,
) {
  const base = slugify(name) || "programa";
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
