import { sql } from "drizzle-orm";
import type { Database } from "@/server/db/database";
import {
  institution,
  type ProgramMetadata,
  program,
  user,
} from "@/server/db/schema";

export type SeedProgram = {
  slug: string;
  name: string;
  metadata: ProgramMetadata;
};

export type SeedInstitution = {
  slug: string;
  acronym: string;
  name: string;
  country: string;
  programs: SeedProgram[];
};

/** Inserts or updates institutions and programs by slug, so it can run again. */
export async function seedCatalog(
  db: Database,
  institutions: SeedInstitution[],
) {
  await db.transaction(async (tx) => {
    for (const { programs, ...fields } of institutions) {
      const [inserted] = await tx
        .insert(institution)
        .values(fields)
        .onConflictDoUpdate({
          target: institution.slug,
          set: {
            acronym: sql`excluded.acronym`,
            name: sql`excluded.name`,
            country: sql`excluded.country`,
          },
        })
        .returning({ id: institution.id });
      if (!inserted)
        throw new Error(`Institution ${fields.slug} was not saved`);
      const institutionId = inserted.id;

      if (programs.length === 0) continue;
      await tx
        .insert(program)
        .values(programs.map((p) => ({ ...p, institutionId })))
        .onConflictDoUpdate({
          target: [program.institutionId, program.slug],
          set: {
            name: sql`excluded.name`,
            metadata: sql`excluded.metadata`,
          },
        });
    }
  });
}

const SAMPLE_AUTHOR = {
  name: "Mi Malla",
  email: "samples@mimalla.invalid",
  username: "mimalla-samples",
};

/** Returns the id of the user that authors the sample curriculums, creating it once. */
export async function seedSampleAuthor(db: Database) {
  await db.insert(user).values(SAMPLE_AUTHOR).onConflictDoNothing();
  const author = await db.query.user.findFirst({
    columns: { id: true },
    where: { email: SAMPLE_AUTHOR.email },
  });
  if (!author) throw new Error("The sample author was not saved");
  return author.id;
}
