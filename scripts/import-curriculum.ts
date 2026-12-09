import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { importFile } from "@/curriculum/import";
import { db } from "@/server/db/client";
import { findProgramByParams } from "@/server/db/queries/catalog";
import { importCurriculum } from "@/server/db/queries/curriculums";
import { findUserByEmail } from "@/server/db/queries/users";

const USAGE =
  "Usage: bun run db:import-curriculum <file.malla> --program <institution>/<program> --author <email> --message <text> [--verified] [--site <url>]";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    program: { type: "string" },
    author: { type: "string" },
    message: { type: "string" },
    verified: { type: "boolean", default: false },
    site: { type: "string" },
  },
});
const [file] = positionals;
const [institutionAcronym, programSlug] = values.program?.split("/") ?? [];
if (
  !file ||
  !institutionAcronym ||
  !programSlug ||
  !values.author ||
  !values.message
) {
  console.error(USAGE);
  process.exit(1);
}
const secret = process.env.REVALIDATE_SECRET;
if (values.site && !secret)
  throw new Error("--site needs REVALIDATE_SECRET, the secret of that app");

const program = await findProgramByParams(db, {
  institutionAcronym,
  programSlug,
});
if (!program) throw new Error(`No program ${values.program}`);
const author = await findUserByEmail(db, values.author);
if (!author) throw new Error(`No user signed up with ${values.author}`);

const text = readFileSync(file, "utf8");
const parsed = importFile(text);
if (parsed.ok && parsed.draft.curriculum.programName !== program.name)
  throw new Error(
    `${file} is a curriculum of "${parsed.draft.curriculum.programName}", not of ${values.program} ("${program.name}")`,
  );

const result = await importCurriculum(db, {
  programId: program.id,
  file: text,
  authorId: author.id,
  message: values.message,
  verified: values.verified,
});
if (!result.ok) throw new Error(`${file}: ${result.reason}`);
console.log(
  result.created
    ? `Saved revision ${result.revisionId} of ${values.program}.`
    : `${values.program} already has this content as its current revision.`,
);

if (values.site) {
  const response = await fetch(new URL("/api/revalidate", values.site), {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}` },
  });
  if (!response.ok)
    throw new Error(`Revalidation failed with status ${response.status}`);
  console.log(`Refreshed the catalog of ${values.site}.`);
}
process.exit(0);
