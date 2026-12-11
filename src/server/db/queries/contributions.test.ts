import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import type { Database } from "@/server/db/database";
import { getCatalog, getProgram } from "@/server/db/queries/catalog";
import {
  proposeChanges,
  publishCurriculum,
} from "@/server/db/queries/contributions";
import {
  getOwnProposal,
  listOwnProposals,
} from "@/server/db/queries/proposals";
import {
  curriculum,
  institution,
  maintainer,
  program,
  proposal,
  revision,
  user,
} from "@/server/db/schema";
import { seedCatalog } from "@/server/db/seed";
import { createTestDatabase } from "@/test/database";

const FILE = readFileSync(
  path.join(
    import.meta.dir,
    "..",
    "sample-curriculums",
    "udp",
    "derecho_2023.malla",
  ),
  "utf8",
);

type FileObject = {
  effectiveYear: number;
  versionName: string;
  courses: { name: string }[];
};

function editFile(change: (file: FileObject) => void, file = FILE) {
  const parsed = JSON.parse(file) as FileObject;
  change(parsed);
  return JSON.stringify(parsed);
}

const renameCourse = (index: number, name: string, file = FILE) =>
  editFile((parsed) => {
    const course = parsed.courses[index];
    if (course) course.name = name;
  }, file);

async function insertUser(
  db: Database,
  username: string,
  { accepted = true, isAdmin = false } = {},
) {
  const [inserted] = await db
    .insert(user)
    .values({
      name: username,
      email: `${username}@example.com`,
      username,
      isAdmin,
      contentLicenseAcceptedAt: accepted ? new Date() : null,
    })
    .returning({ id: user.id });
  if (!inserted) throw new Error("User was not saved");
  return inserted.id;
}

async function setUp() {
  const db = await createTestDatabase();
  await seedCatalog(db, [
    {
      slug: "udp",
      acronym: "UDP",
      name: "Universidad Diego Portales",
      country: "CL",
      programs: [
        { slug: "derecho", name: "Derecho", metadata: {} },
        { slug: "psicologia", name: "Psicología", metadata: {} },
      ],
    },
    {
      slug: "uch",
      acronym: "UCH",
      name: "Universidad de Chile",
      country: "CL",
      programs: [{ slug: "medicina", name: "Medicina", metadata: {} }],
    },
  ]);
  const udp = await db.query.institution.findFirst({ where: { slug: "udp" } });
  const derecho = await db.query.program.findFirst({
    where: { slug: "derecho" },
  });
  const medicina = await db.query.program.findFirst({
    where: { slug: "medicina" },
  });
  if (!udp || !derecho || !medicina) throw new Error("Setup failed");
  return {
    db,
    ana: await insertUser(db, "ana"),
    bea: await insertUser(db, "bea"),
    udpId: udp.id,
    derechoId: derecho.id,
    medicinaId: medicina.id,
  };
}

type Setup = Awaited<ReturnType<typeof setUp>>;

function publishDerecho(
  { db, udpId, derechoId }: Setup,
  authorId: string,
  file = FILE,
) {
  return publishCurriculum(db, {
    authorId,
    acceptLicense: false,
    institution: { id: udpId },
    program: { id: derechoId },
    file,
    title: "",
    description: "",
  });
}

async function publishedCurriculum(db: Database) {
  const saved = await db.query.curriculum.findFirst({
    with: { currentRevision: true },
  });
  if (!saved?.currentRevision) throw new Error("No curriculum was published");
  return { ...saved, currentRevision: saved.currentRevision };
}

describe("publishCurriculum", () => {
  test("publishes a curriculum for a program and year that has none", async () => {
    const setup = await setUp();

    const result = await publishDerecho(setup, setup.ana);

    expect(result).toEqual({
      ok: true,
      outcome: "published",
      path: "udp/derecho/2023",
    });
    const saved = await publishedCurriculum(setup.db);
    expect(saved.effectiveYear).toBe(2023);
    expect(saved.currentRevision.authorId).toBe(setup.ana);
    expect(saved.currentRevision.parentRevisionId).toBeNull();
    expect(await setup.db.select().from(maintainer)).toEqual([
      expect.objectContaining({ curriculumId: saved.id, userId: setup.ana }),
    ]);
  });

  test("names the curriculum after its program and institution in the catalog", async () => {
    const setup = await setUp();
    const file = editFile((parsed) => {
      Object.assign(parsed, {
        program: { name: "derecho udp", institution: "udp" },
      });
    });

    await publishDerecho(setup, setup.ana, file);

    const { currentRevision } = await publishedCurriculum(setup.db);
    expect(currentRevision.content).toMatchObject({
      program: { name: "Derecho", institution: "Universidad Diego Portales" },
    });
  });

  test("creates an institution and a program outside Chile, public at once", async () => {
    const { db, ana } = await setUp();

    const result = await publishCurriculum(db, {
      authorId: ana,
      acceptLicense: false,
      institution: {
        name: "Universidad de Antioquia",
        acronym: "UdeA",
        country: "CO",
      },
      program: { name: "Derecho", department: "Facultad de Derecho" },
      file: FILE,
      title: "",
      description: "",
    });

    expect(result).toEqual({
      ok: true,
      outcome: "published",
      path: "udea/derecho/2023",
    });
    expect(
      await getProgram(db, {
        institutionAcronym: "udea",
        programSlug: "derecho",
      }),
    ).toMatchObject({
      name: "Derecho",
      institution: { name: "Universidad de Antioquia", acronym: "UdeA" },
      effectiveYears: [2023],
    });
    const catalog = await getCatalog(db);
    expect(catalog.map(({ name }) => name)).toContain(
      "Universidad de Antioquia",
    );
  });

  test("names an institution without acronym after its name", async () => {
    const { db, ana } = await setUp();

    const result = await publishCurriculum(db, {
      authorId: ana,
      acceptLicense: false,
      institution: {
        name: "Instituto Tecnológico de Monterrey",
        acronym: "",
        country: "MX",
      },
      program: { name: "Derecho", department: "" },
      file: FILE,
      title: "",
      description: "",
    });

    expect(result).toMatchObject({
      path: "instituto-tecnologico-de-monterrey/derecho/2023",
    });
  });

  test("adds the country to the slug of an institution that shares an acronym", async () => {
    const { db, ana } = await setUp();

    const result = await publishCurriculum(db, {
      authorId: ana,
      acceptLicense: false,
      institution: {
        name: "Universidad del Pacífico",
        acronym: "UDP",
        country: "PE",
      },
      program: { name: "Derecho", department: "" },
      file: FILE,
      title: "",
      description: "",
    });

    expect(result).toMatchObject({ path: "udp-pe/derecho/2023" });
  });

  test("refuses a new institution that is already in the catalog", async () => {
    const { db, ana } = await setUp();

    const result = await publishCurriculum(db, {
      authorId: ana,
      acceptLicense: false,
      institution: { name: "universidad de chile", acronym: "", country: "CL" },
      program: { name: "Derecho", department: "" },
      file: FILE,
      title: "",
      description: "",
    });

    expect(result).toEqual({
      ok: false,
      reason:
        "«Universidad de Chile» ya está en el catálogo. Elígela de la lista.",
    });
    expect(await db.select().from(institution)).toHaveLength(2);
    expect(await db.select().from(curriculum)).toHaveLength(0);
  });

  test("refuses a new program that the institution already has", async () => {
    const { db, ana, udpId } = await setUp();

    const result = await publishCurriculum(db, {
      authorId: ana,
      acceptLicense: false,
      institution: { id: udpId },
      program: { name: "psicologia", department: "" },
      file: FILE,
      title: "",
      description: "",
    });

    expect(result).toEqual({
      ok: false,
      reason: "«Psicología» ya está en el catálogo. Elígelo de la lista.",
    });
    expect(await db.select().from(program)).toHaveLength(3);
  });

  test("creates an institution that shares its name with one of another country", async () => {
    const { db, ana } = await setUp();

    const result = await publishCurriculum(db, {
      authorId: ana,
      acceptLicense: false,
      institution: {
        name: "Universidad de Chile",
        acronym: "UCH",
        country: "AR",
      },
      program: { name: "Derecho", department: "" },
      file: FILE,
      title: "",
      description: "",
    });

    expect(result).toMatchObject({ ok: true, path: "uch-ar/derecho/2023" });
  });

  test("refuses a new institution whose acronym is taken in its country", async () => {
    const { db, ana } = await setUp();

    const result = await publishCurriculum(db, {
      authorId: ana,
      acceptLicense: false,
      institution: { name: "Otra Universidad", acronym: "udp", country: "CL" },
      program: { name: "Derecho", department: "" },
      file: FILE,
      title: "",
      description: "",
    });

    expect(result).toEqual({
      ok: false,
      reason:
        "«Universidad Diego Portales» ya está en el catálogo. Elígela de la lista.",
    });
  });

  test("creates a program that shares its name with one of another department", async () => {
    const { db, ana, udpId } = await setUp();

    const result = await publishCurriculum(db, {
      authorId: ana,
      acceptLicense: false,
      institution: { id: udpId },
      program: { name: "Psicología", department: "Sede Santiago Centro" },
      file: FILE,
      title: "",
      description: "",
    });

    expect(result).toMatchObject({
      ok: true,
      path: "udp/psicologia-2/2023",
    });
  });

  test("gives English slugs to names without letters", async () => {
    const { db, ana } = await setUp();

    const result = await publishCurriculum(db, {
      authorId: ana,
      acceptLicense: false,
      institution: { name: "東京大学", acronym: "", country: "JP" },
      program: { name: "法学", department: "" },
      file: FILE,
      title: "",
      description: "",
    });

    expect(result).toMatchObject({
      ok: true,
      path: "institution/program/2023",
    });
  });

  test("refuses a program of another institution", async () => {
    const { db, ana, udpId, medicinaId } = await setUp();

    const result = await publishCurriculum(db, {
      authorId: ana,
      acceptLicense: false,
      institution: { id: udpId },
      program: { id: medicinaId },
      file: FILE,
      title: "",
      description: "",
    });

    expect(result.ok).toBe(false);
  });

  test("turns an upload for an existing program and year into a proposal", async () => {
    const setup = await setUp();
    await publishDerecho(setup, setup.ana);
    const { currentRevision } = await publishedCurriculum(setup.db);

    const result = await publishDerecho(
      setup,
      setup.bea,
      renameCourse(0, "Historia del Derecho"),
    );

    if (!result.ok || result.outcome !== "proposed")
      throw new Error("Expected a proposal");
    expect(await setup.db.select().from(curriculum)).toHaveLength(1);
    expect(await setup.db.select().from(revision)).toHaveLength(1);
    const saved = await setup.db.query.proposal.findFirst();
    expect(saved).toMatchObject({
      id: result.proposalId,
      authorId: setup.bea,
      baseRevisionId: currentRevision.id,
      status: "open",
    });
  });

  test("makes a maintainer's upload the current revision directly", async () => {
    const setup = await setUp();
    await publishDerecho(setup, setup.ana);
    const first = await publishedCurriculum(setup.db);

    const result = await publishDerecho(
      setup,
      setup.ana,
      renameCourse(0, "Historia del Derecho"),
    );

    expect(result).toMatchObject({ ok: true, outcome: "revised" });
    const saved = await publishedCurriculum(setup.db);
    expect(saved.currentRevision.parentRevisionId).toBe(
      first.currentRevision.id,
    );
    expect(await setup.db.select().from(proposal)).toHaveLength(0);
  });

  test("turns an admin's upload into a proposal", async () => {
    const setup = await setUp();
    await publishDerecho(setup, setup.ana);
    const admin = await insertUser(setup.db, "admin", { isAdmin: true });

    const result = await publishDerecho(
      setup,
      admin,
      renameCourse(0, "Historia del Derecho"),
    );

    expect(result).toMatchObject({ ok: true, outcome: "proposed" });
    expect(await setup.db.select().from(revision)).toHaveLength(1);
  });

  test("limits an admin's proposals too", async () => {
    const setup = await setUp();
    await publishDerecho(setup, setup.ana);
    const admin = await insertUser(setup.db, "admin", { isAdmin: true });
    for (let index = 0; index < 20; index++)
      await publishDerecho(setup, admin, renameCourse(0, `Curso ${index}`));

    expect(
      await publishDerecho(setup, admin, renameCourse(0, "Curso 20")),
    ).toMatchObject({ ok: false });
  });

  test("refuses a proposal identical to one the author has open", async () => {
    const setup = await setUp();
    await publishDerecho(setup, setup.ana);
    const file = renameCourse(0, "Historia del Derecho");
    await publishDerecho(setup, setup.bea, file);

    expect(await publishDerecho(setup, setup.bea, file)).toEqual({
      ok: false,
      reason: "Ya enviaste una propuesta abierta con estos mismos cambios.",
    });
    await setup.db.update(proposal).set({ status: "closed" });
    expect((await publishDerecho(setup, setup.bea, file)).ok).toBe(true);
  });

  test("refuses an upload without changes", async () => {
    const setup = await setUp();
    await publishDerecho(setup, setup.ana);

    expect(await publishDerecho(setup, setup.bea)).toEqual({
      ok: false,
      reason: "Tu malla no tiene cambios respecto de la publicada.",
    });
  });

  test("refuses a file that is not a curriculum", async () => {
    const setup = await setUp();

    expect((await publishDerecho(setup, setup.ana, "{}")).ok).toBe(false);
  });

  test("allows 3 published curriculums per user per day", async () => {
    const setup = await setUp();
    const publishYear = (year: number) =>
      publishDerecho(
        setup,
        setup.ana,
        editFile((parsed) => {
          parsed.effectiveYear = year;
        }),
      );
    for (const year of [2020, 2021, 2022])
      expect((await publishYear(year)).ok).toBe(true);

    expect(await publishYear(2023)).toEqual({
      ok: false,
      reason:
        "Puedes publicar hasta 3 mallas por día. Vuelve a intentarlo mañana.",
    });

    await setup.db
      .update(revision)
      .set({ createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000) });
    expect((await publishYear(2023)).ok).toBe(true);
  });

  test("keeps the daily limit when publications arrive at once", async () => {
    const setup = await setUp();
    const publishYear = (year: number) =>
      publishDerecho(
        setup,
        setup.ana,
        editFile((parsed) => {
          parsed.effectiveYear = year;
        }),
      );

    const results = await Promise.all(
      [2020, 2021, 2022, 2023, 2024].map(publishYear),
    );

    expect(results.filter((result) => result.ok)).toHaveLength(3);
    expect(await setup.db.select().from(curriculum)).toHaveLength(3);
  });

  test("allows 20 proposals per user per day", async () => {
    const setup = await setUp();
    await publishDerecho(setup, setup.ana);
    const propose = (index: number) =>
      publishDerecho(setup, setup.bea, renameCourse(0, `Curso ${index}`));
    for (let index = 0; index < 20; index++)
      expect((await propose(index)).ok).toBe(true);

    expect(await propose(20)).toEqual({
      ok: false,
      reason:
        "Puedes enviar hasta 20 propuestas por día. Vuelve a intentarlo mañana.",
    });
  });
});

describe("content license", () => {
  test("is required before the first contribution", async () => {
    const setup = await setUp();
    const carla = await insertUser(setup.db, "carla", { accepted: false });

    expect(await publishDerecho(setup, carla)).toEqual({
      ok: false,
      reason:
        "Acepta la licencia CC BY-SA 4.0 para publicar tu primera contribución.",
    });
    expect(await setup.db.select().from(curriculum)).toHaveLength(0);
  });

  test("is stored when accepted with the first contribution", async () => {
    const setup = await setUp();
    const carla = await insertUser(setup.db, "carla", { accepted: false });

    const result = await publishCurriculum(setup.db, {
      authorId: carla,
      acceptLicense: true,
      institution: { id: setup.udpId },
      program: { id: setup.derechoId },
      file: FILE,
      title: "",
      description: "",
    });

    expect(result.ok).toBe(true);
    const saved = await setup.db.query.user.findFirst({ where: { id: carla } });
    expect(saved?.contentLicenseAcceptedAt).toBeInstanceOf(Date);
  });
});

describe("proposeChanges", () => {
  async function editCurrent(setup: Setup, authorId: string, file: string) {
    const { id, currentRevision } = await publishedCurriculum(setup.db);
    return proposeChanges(setup.db, {
      authorId,
      acceptLicense: false,
      curriculumId: id,
      baseRevisionId: currentRevision.id,
      file,
      title: "Corrige el nombre del primer curso",
      description: "Según el plan de estudios oficial.",
    });
  }

  test("creates a proposal with a title and a description", async () => {
    const setup = await setUp();
    await publishDerecho(setup, setup.ana);

    const result = await editCurrent(
      setup,
      setup.bea,
      renameCourse(0, "Historia del Derecho"),
    );

    if (!result.ok || result.outcome !== "proposed")
      throw new Error("Expected a proposal");
    expect(await listOwnProposals(setup.db, setup.bea)).toEqual([
      expect.objectContaining({
        id: result.proposalId,
        title: "Corrige el nombre del primer curso",
        status: "open",
        path: "udp/derecho/2023",
      }),
    ]);
  });

  test("shows a proposal and its changes only to its author", async () => {
    const setup = await setUp();
    await publishDerecho(setup, setup.ana);
    const result = await editCurrent(
      setup,
      setup.bea,
      renameCourse(0, "Historia del Derecho"),
    );
    if (!result.ok || result.outcome !== "proposed")
      throw new Error("Expected a proposal");

    const own = await getOwnProposal(setup.db, {
      proposalId: result.proposalId,
      authorId: setup.bea,
    });

    expect(own?.description).toBe("Según el plan de estudios oficial.");
    const names = (curriculum?: { courses: { name: string }[] }) =>
      curriculum?.courses.map(({ name }) => name);
    expect(names(own?.proposed)).toContain("Historia del Derecho");
    expect(names(own?.base)).not.toContain("Historia del Derecho");
    expect(
      await getOwnProposal(setup.db, {
        proposalId: result.proposalId,
        authorId: setup.ana,
      }),
    ).toBeNull();
  });

  test("keeps the program and effective year of the curriculum", async () => {
    const setup = await setUp();
    await publishDerecho(setup, setup.ana);

    await editCurrent(
      setup,
      setup.bea,
      editFile((parsed) => {
        parsed.effectiveYear = 1999;
        parsed.versionName = "v7";
      }),
    );

    const saved = await setup.db.query.proposal.findFirst();
    expect(saved?.content).toMatchObject({
      effectiveYear: 2023,
      versionName: "v7",
    });
  });

  test("merges a maintainer's change made on an older revision", async () => {
    const setup = await setUp();
    await publishDerecho(setup, setup.ana);
    const first = await publishedCurriculum(setup.db);
    await publishDerecho(setup, setup.ana, renameCourse(0, "Historia"));

    const result = await proposeChanges(setup.db, {
      authorId: setup.ana,
      acceptLicense: false,
      curriculumId: first.id,
      baseRevisionId: first.currentRevision.id,
      file: renameCourse(1, "Teoría"),
      title: "Renombra el segundo curso",
      description: "",
    });

    expect(result).toMatchObject({ ok: true, outcome: "revised" });
    const saved = await publishedCurriculum(setup.db);
    const names = (
      saved.currentRevision.content as {
        courses: { id: string; name: string }[];
      }
    ).courses.map(({ id, name }) => [id, name]);
    const [first0, first1] = (JSON.parse(FILE) as { courses: { id: string }[] })
      .courses;
    expect(names).toContainEqual([first0?.id ?? "", "Historia"]);
    expect(names).toContainEqual([first1?.id ?? "", "Teoría"]);
    expect(saved.currentRevision.message).toBe("Renombra el segundo curso");
  });

  test("refuses a maintainer's change that conflicts with a newer revision", async () => {
    const setup = await setUp();
    await publishDerecho(setup, setup.ana);
    const first = await publishedCurriculum(setup.db);
    await publishDerecho(setup, setup.ana, renameCourse(0, "Historia"));

    const result = await proposeChanges(setup.db, {
      authorId: setup.ana,
      acceptLicense: false,
      curriculumId: first.id,
      baseRevisionId: first.currentRevision.id,
      file: renameCourse(0, "Introducción"),
      title: "Renombra el primer curso",
      description: "",
    });

    expect(result.ok).toBe(false);
    expect(await setup.db.select().from(revision)).toHaveLength(2);
  });

  test("refuses a proposal from an older revision that equals the current one", async () => {
    const setup = await setUp();
    await publishDerecho(setup, setup.ana);
    const first = await publishedCurriculum(setup.db);
    const renamed = renameCourse(0, "Historia");
    await publishDerecho(setup, setup.ana, renamed);

    const result = await proposeChanges(setup.db, {
      authorId: setup.bea,
      acceptLicense: false,
      curriculumId: first.id,
      baseRevisionId: first.currentRevision.id,
      file: renamed,
      title: "Renombra el primer curso",
      description: "",
    });

    expect(result).toEqual({
      ok: false,
      reason: "Tu malla no tiene cambios respecto de la publicada.",
    });
  });

  test("refuses a base revision of another curriculum", async () => {
    const setup = await setUp();
    await publishDerecho(setup, setup.ana);
    const { currentRevision } = await publishedCurriculum(setup.db);
    await publishDerecho(
      setup,
      setup.ana,
      editFile((parsed) => {
        parsed.effectiveYear = 2024;
      }),
    );
    const other = await setup.db.query.curriculum.findFirst({
      where: { effectiveYear: 2024 },
    });
    if (!other) throw new Error("Setup failed");

    const result = await proposeChanges(setup.db, {
      authorId: setup.bea,
      acceptLicense: false,
      curriculumId: other.id,
      baseRevisionId: currentRevision.id,
      file: renameCourse(0, "Historia"),
      title: "Cambio",
      description: "",
    });

    expect(result.ok).toBe(false);
    expect(
      await setup.db
        .select()
        .from(proposal)
        .where(eq(proposal.authorId, setup.bea)),
    ).toHaveLength(0);
  });
});
