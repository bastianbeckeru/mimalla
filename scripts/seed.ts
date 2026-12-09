import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { db } from "@/server/db/client";
import { SEED_INSTITUTIONS } from "@/server/db/programs";
import { findProgramId } from "@/server/db/queries/catalog";
import { importCurriculum } from "@/server/db/queries/curriculums";
import { user } from "@/server/db/schema";
import { seedCatalog } from "@/server/db/seed";

const SAMPLES = path.join(
  import.meta.dir,
  "..",
  "src",
  "server",
  "db",
  "sample-curriculums",
);
const SAMPLE_AUTHOR = {
  name: "Mi Malla",
  email: "samples@mimalla.invalid",
  username: "mimalla-samples",
};

const { values } = parseArgs({
  options: { samples: { type: "boolean", default: false } },
});

await seedCatalog(db, SEED_INSTITUTIONS);
console.log(
  `Seeded ${SEED_INSTITUTIONS.length} institutions and ${SEED_INSTITUTIONS.flatMap((i) => i.programs).length} programs.`,
);

if (values.samples) {
  await db.insert(user).values(SAMPLE_AUTHOR).onConflictDoNothing();
  const author = await db.query.user.findFirst({
    where: { email: SAMPLE_AUTHOR.email },
  });
  if (!author) throw new Error("The sample author was not saved");

  let created = 0;
  for (const institutionAcronym of readdirSync(SAMPLES)) {
    for (const file of readdirSync(path.join(SAMPLES, institutionAcronym))) {
      const programSlug = file.replace(/_\d+\.malla$/, "");
      const programId = await findProgramId(db, {
        institutionAcronym,
        programSlug,
      });
      if (!programId)
        throw new Error(`${file} names a program missing from programs.ts`);
      const result = await importCurriculum(db, {
        programId,
        file: readFileSync(
          path.join(SAMPLES, institutionAcronym, file),
          "utf8",
        ),
        authorId: author.id,
        message: "Malla de ejemplo",
        verified: false,
      });
      if (!result.ok) throw new Error(`${file}: ${result.reason}`);
      if (result.created) created++;
    }
  }
  console.log(`Imported ${created} new sample revisions.`);
}
process.exit(0);
