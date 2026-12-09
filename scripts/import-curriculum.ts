import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { db } from "@/server/db/client";
import { findProgramId } from "@/server/db/queries/catalog";
import { importCurriculum } from "@/server/db/queries/curriculums";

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

const programId = await findProgramId(db, { institutionAcronym, programSlug });
if (!programId) throw new Error(`No program ${values.program}`);
const author = await db.query.user.findFirst({
  where: { email: values.author },
});
if (!author) throw new Error(`No user signed up with ${values.author}`);

const result = await importCurriculum(db, {
  programId,
  file: readFileSync(file, "utf8"),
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
