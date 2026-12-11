import { readFileSync } from "node:fs";
import path from "node:path";
import type { Database } from "@/server/db/database";
import {
  proposeChanges,
  publishCurriculum,
} from "@/server/db/queries/contributions";
import { user } from "@/server/db/schema";
import { seedCatalog } from "@/server/db/seed";
import { createTestDatabase } from "@/test/database";

const DAY_MS = 24 * 60 * 60 * 1000;

export const SAMPLE_FILE = readFileSync(
  path.join(
    import.meta.dir,
    "..",
    "server",
    "db",
    "sample-curriculums",
    "udp",
    "derecho_2023.malla",
  ),
  "utf8",
);

export const daysFromNow = (days: number) =>
  new Date(Date.now() + days * DAY_MS);

export function renameCourse(index: number, name: string, file = SAMPLE_FILE) {
  const parsed = JSON.parse(file) as { courses: { name: string }[] };
  const course = parsed.courses[index];
  if (!course) throw new Error(`There is no course ${index}`);
  course.name = name;
  return JSON.stringify(parsed);
}

export async function insertUser(
  db: Database,
  username: string,
  { isAdmin = false, createdAt = daysFromNow(-30) } = {},
) {
  const [inserted] = await db
    .insert(user)
    .values({
      name: username,
      email: `${username}@example.com`,
      username,
      isAdmin,
      contentLicenseAcceptedAt: new Date(),
      createdAt,
    })
    .returning({ id: user.id });
  if (!inserted) throw new Error("User was not saved");
  return inserted.id;
}

/** A catalog with one curriculum, published by its maintainer. */
export async function setUpCurriculum() {
  const db = await createTestDatabase();
  await seedCatalog(db, [
    {
      slug: "udp",
      acronym: "UDP",
      name: "Universidad Diego Portales",
      country: "CL",
      programs: [{ slug: "derecho", name: "Derecho", metadata: {} }],
    },
  ]);
  const derecho = await db.query.program.findFirst({
    where: { slug: "derecho" },
    with: { institution: true },
  });
  if (!derecho) throw new Error("Setup failed");
  const maintainerId = await insertUser(db, "mantenedora");
  const published = await publishCurriculum(db, {
    authorId: maintainerId,
    acceptLicense: true,
    institution: { id: derecho.institution.id },
    program: { id: derecho.id },
    file: SAMPLE_FILE,
    title: "",
    description: "",
  });
  if (!published.ok) throw new Error(published.reason);
  const saved = await db.query.curriculum.findFirst();
  if (!saved?.currentRevisionId) throw new Error("Setup failed");
  return {
    db,
    maintainerId,
    curriculumId: saved.id,
    firstRevisionId: saved.currentRevisionId,
  };
}

export type CurriculumSetup = Awaited<ReturnType<typeof setUpCurriculum>>;

export async function propose(
  { db, curriculumId }: CurriculumSetup,
  authorId: string,
  { file, baseRevisionId }: { file: string; baseRevisionId: string },
) {
  const result = await proposeChanges(db, {
    authorId,
    acceptLicense: true,
    curriculumId,
    baseRevisionId,
    file,
    title: "Corrige un ramo",
    description: "",
  });
  if (!result.ok || result.outcome !== "proposed")
    throw new Error(JSON.stringify(result));
  return result.proposalId;
}

export async function currentRevision({ db, curriculumId }: CurriculumSetup) {
  const found = await db.query.curriculum.findFirst({
    where: { id: curriculumId },
    with: { currentRevision: true },
  });
  if (!found?.currentRevision) throw new Error("No current revision");
  return found.currentRevision;
}
