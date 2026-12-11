import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  findCurrentRevision,
  findCurriculumId,
  getCatalog,
  getCurrentRevisionFile,
  getCurriculum,
  getCurriculumParams,
  getProgram,
  getRevisionFile,
} from "@/server/db/queries/catalog";
import { importCurriculum } from "@/server/db/queries/curriculums";
import {
  listInstitutionOptions,
  listProgramOptions,
} from "@/server/db/queries/institutions";
import { curriculum, revision, user } from "@/server/db/schema";
import { seedCatalog } from "@/server/db/seed";
import { createTestDatabase } from "@/test/database";

const SAMPLE = path.join(import.meta.dir, "..", "sample-curriculums");
const readSample = (file: string) =>
  readFileSync(path.join(SAMPLE, file), "utf8");

async function setUp() {
  const db = await createTestDatabase();
  await seedCatalog(db, [
    {
      slug: "udp",
      acronym: "UDP",
      name: "Universidad Diego Portales",
      country: "CL",
      programs: [
        {
          slug: "derecho",
          name: "Derecho",
          metadata: {
            department: { name: "Facultad de Derecho", acronym: "FD" },
            schedule: "DAYTIME",
          },
        },
        { slug: "psicologia", name: "Psicología", metadata: {} },
      ],
    },
  ]);
  const [author] = await db
    .insert(user)
    .values({ name: "Admin", email: "admin@example.com", username: "admin" })
    .returning();
  const derecho = await db.query.program.findFirst({
    where: { slug: "derecho" },
  });
  if (!author || !derecho) throw new Error("Setup failed");
  return { db, authorId: author.id, programId: derecho.id };
}

describe("importCurriculum", () => {
  test("stores a file as the first revision and makes it current", async () => {
    const { db, authorId, programId } = await setUp();

    const result = await importCurriculum(db, {
      programId,
      file: readSample("udp/derecho_2023.malla"),
      authorId,
      message: "Importada desde el repositorio",
      verified: true,
    });

    expect(result).toMatchObject({ ok: true, created: true });
    const saved = await db.query.curriculum.findFirst({
      with: { currentRevision: true },
    });
    expect(saved?.effectiveYear).toBe(2023);
    expect(saved?.currentRevisionId).toBe(saved?.verifiedRevisionId ?? "");
    expect(saved?.currentRevision?.parentRevisionId).toBeNull();
    expect(saved?.currentRevision?.authorId).toBe(authorId);
  });

  test("does not add a revision when the content is the same", async () => {
    const { db, authorId, programId } = await setUp();
    const input = {
      programId,
      file: readSample("udp/derecho_2023.malla"),
      authorId,
      message: "Importada",
      verified: false,
    };

    await importCurriculum(db, input);
    const again = await importCurriculum(db, input);

    expect(again).toMatchObject({ ok: true, created: false });
    expect(await db.select().from(revision)).toHaveLength(1);
  });

  test("verifies the current revision when the same file comes verified", async () => {
    const { db, authorId, programId } = await setUp();
    const input = {
      programId,
      file: readSample("udp/derecho_2023.malla"),
      authorId,
      message: "Importada",
    };

    const first = await importCurriculum(db, { ...input, verified: false });
    await importCurriculum(db, { ...input, verified: true });

    if (!first.ok) throw new Error("Import failed");
    const saved = await db.query.curriculum.findFirst();
    expect(saved?.verifiedRevisionId).toBe(first.revisionId);
  });

  test("adds a changed file as a child of the current revision", async () => {
    const { db, authorId, programId } = await setUp();
    const file = readSample("udp/derecho_2023.malla");
    const first = await importCurriculum(db, {
      programId,
      file,
      authorId,
      message: "Importada",
      verified: true,
    });
    const changed = JSON.parse(file);
    changed.versionName = "v6.1";

    const second = await importCurriculum(db, {
      programId,
      file: JSON.stringify(changed),
      authorId,
      message: "Nuevo nombre de versión",
      verified: false,
    });

    if (!first.ok || !second.ok) throw new Error("Import failed");
    const saved = await db.query.curriculum.findFirst();
    expect(saved?.currentRevisionId).toBe(second.revisionId);
    expect(saved?.verifiedRevisionId).toBe(first.revisionId);
    const child = await db.query.revision.findFirst({
      where: { id: second.revisionId },
    });
    expect(child?.parentRevisionId).toBe(first.revisionId);
  });

  test("rejects a file that is not a valid curriculum", async () => {
    const { db, authorId, programId } = await setUp();

    const result = await importCurriculum(db, {
      programId,
      file: "{}",
      authorId,
      message: "Importada",
      verified: false,
    });

    expect(result.ok).toBe(false);
    expect(await db.select().from(curriculum)).toHaveLength(0);
  });
});

describe("catalog queries", () => {
  test("list only programs with a published curriculum", async () => {
    const { db, authorId, programId } = await setUp();
    await importCurriculum(db, {
      programId,
      file: readSample("udp/derecho_2023.malla"),
      authorId,
      message: "Importada",
      verified: true,
    });

    expect(await getCatalog(db)).toEqual([
      {
        name: "Universidad Diego Portales",
        acronym: "UDP",
        departments: [
          {
            name: "Facultad de Derecho",
            programs: [
              { name: "Derecho", path: "udp/derecho", effectiveYears: [2023] },
            ],
          },
        ],
      },
    ]);
    expect(await getCurriculumParams(db)).toEqual([
      {
        institutionAcronym: "udp",
        programSlug: "derecho",
        effectiveYear: "2023",
      },
    ]);
  });

  test("read a program and the curriculum of its current revision", async () => {
    const { db, authorId, programId } = await setUp();
    await importCurriculum(db, {
      programId,
      file: readSample("udp/derecho_2023.malla"),
      authorId,
      message: "Importada",
      verified: true,
    });
    const params = { institutionAcronym: "udp", programSlug: "derecho" };

    expect(await getProgram(db, params)).toEqual({
      name: "Derecho",
      path: "udp/derecho",
      institution: { name: "Universidad Diego Portales", acronym: "UDP" },
      schedule: "DAYTIME",
      effectiveYears: [2023],
    });
    const saved = await getCurriculum(db, { ...params, effectiveYear: "2023" });
    expect(saved?.programName).toBe("Derecho");
    expect(
      await getCurriculum(db, { ...params, effectiveYear: "1999" }),
    ).toBeNull();
    expect(
      await getProgram(db, {
        institutionAcronym: "udp",
        programSlug: "psicologia",
      }),
    ).toBeNull();
  });

  test("find the current revision of a curriculum to edit it", async () => {
    const { db, authorId, programId } = await setUp();
    const imported = await importCurriculum(db, {
      programId,
      file: readSample("udp/derecho_2023.malla"),
      authorId,
      message: "Importada",
      verified: true,
    });
    if (!imported.ok) throw new Error("Import failed");

    const curriculumId = await findCurriculumId(db, {
      institutionAcronym: "udp",
      programSlug: "derecho",
      effectiveYear: "2023",
    });

    expect(curriculumId).toBe(imported.curriculumId);
    const current = await findCurrentRevision(db, imported.curriculumId);
    expect(current).toMatchObject({
      curriculumId: imported.curriculumId,
      revisionId: imported.revisionId,
      path: "udp/derecho/2023",
    });
    expect(JSON.parse(current?.file ?? "{}").effectiveYear).toBe(2023);
    expect(await findCurrentRevision(db, "cur_missing")).toBeNull();
  });

  test("read the current revision of a curriculum with the first one, and any revision by id", async () => {
    const { db, authorId, programId } = await setUp();
    const file = readSample("udp/derecho_2023.malla");
    const first = await importCurriculum(db, {
      programId,
      file,
      authorId,
      message: "Importada",
      verified: true,
    });
    const second = await importCurriculum(db, {
      programId,
      file: JSON.stringify({ ...JSON.parse(file), versionName: "v6.1" }),
      authorId,
      message: "Nuevo nombre de versión",
      verified: false,
    });
    if (!first.ok || !second.ok) throw new Error("Import failed");
    const params = {
      institutionAcronym: "udp",
      programSlug: "derecho",
      effectiveYear: "2023",
    };

    const current = await getCurrentRevisionFile(db, params);

    expect(current).toMatchObject({
      revisionId: second.revisionId,
      firstRevisionId: first.revisionId,
    });
    expect(JSON.parse(current?.file ?? "{}").versionName).toBe("v6.1");
    const firstFile = await getRevisionFile(db, first.revisionId);
    expect(JSON.parse(firstFile ?? "{}").versionName).not.toBe("v6.1");
    expect(await getRevisionFile(db, "rev_missing")).toBeNull();
    expect(
      await getCurrentRevisionFile(db, { ...params, effectiveYear: "1999" }),
    ).toBeNull();
  });

  test("list the institutions and programs to publish for", async () => {
    const { db, authorId, programId } = await setUp();
    const imported = await importCurriculum(db, {
      programId,
      file: readSample("udp/derecho_2023.malla"),
      authorId,
      message: "Importada",
      verified: true,
    });

    if (!imported.ok) throw new Error("Import failed");

    const institutions = await listInstitutionOptions(db);
    expect(institutions).toEqual([
      expect.objectContaining({
        name: "Universidad Diego Portales",
        acronym: "UDP",
        country: "CL",
      }),
    ]);
    expect(await listProgramOptions(db, institutions[0]?.id ?? "")).toEqual([
      {
        id: programId,
        name: "Derecho",
        department: "Facultad de Derecho",
        curriculums: [{ id: imported.curriculumId, effectiveYear: 2023 }],
      },
      expect.objectContaining({ name: "Psicología", curriculums: [] }),
    ]);
  });
});
