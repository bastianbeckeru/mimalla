import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { db } from "@/server/db/client";
import { SEED_INSTITUTIONS } from "@/server/db/programs";
import { findProgramByParams } from "@/server/db/queries/catalog";
import { importCurriculum } from "@/server/db/queries/curriculums";
import { hasAdmin } from "@/server/db/queries/users";
import { seedCatalog, seedSampleAuthor } from "@/server/db/seed";

const SAMPLES = path.join(
  import.meta.dir,
  "..",
  "src",
  "server",
  "db",
  "sample-curriculums",
);
const { values } = parseArgs({
  options: { samples: { type: "boolean", default: false } },
});

if (values.samples && (await hasAdmin(db)))
  throw new Error(
    "This database has an admin, so it looks like production. Sample curriculums go only into development databases.",
  );

await seedCatalog(db, SEED_INSTITUTIONS);
console.log(
  `Seeded ${SEED_INSTITUTIONS.length} institutions and ${SEED_INSTITUTIONS.flatMap((i) => i.programs).length} programs.`,
);

if (values.samples) {
  const authorId = await seedSampleAuthor(db);

  let created = 0;
  for (const institutionAcronym of readdirSync(SAMPLES)) {
    for (const file of readdirSync(path.join(SAMPLES, institutionAcronym))) {
      const programSlug = file.replace(/_\d+\.malla$/, "");
      const program = await findProgramByParams(db, {
        institutionAcronym,
        programSlug,
      });
      if (!program)
        throw new Error(`${file} names a program missing from programs.ts`);
      const result = await importCurriculum(db, {
        programId: program.id,
        file: readFileSync(
          path.join(SAMPLES, institutionAcronym, file),
          "utf8",
        ),
        authorId,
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
