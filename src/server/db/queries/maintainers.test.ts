import { describe, expect, test } from "bun:test";
import {
  addMaintainer,
  listInvitable,
  listMaintainers,
  replaceMaintainer,
  stopMaintaining,
} from "@/server/db/queries/maintainers";
import {
  approveProposal,
  commentOnProposal,
} from "@/server/db/queries/reviews";
import {
  type CurriculumSetup,
  currentRevision,
  daysFromNow,
  insertUser,
  propose,
  renameCourse,
  setUpCurriculum,
} from "@/test/proposals";

async function maintainerNames(setup: CurriculumSetup) {
  const maintainers = await listMaintainers(
    setup.db,
    setup.curriculumId,
    new Date(),
  );
  return maintainers.map(({ user }) => user.username).sort();
}

async function mergeProposals(
  setup: CurriculumSetup,
  authorId: string,
  count: number,
) {
  for (let index = 0; index < count; index++) {
    const proposalId = await propose(setup, authorId, {
      file: renameCourse(index, `Ramo de ${authorId} ${index}`),
      baseRevisionId: (await currentRevision(setup)).id,
    });
    const result = await approveProposal(setup.db, {
      proposalId,
      userId: setup.maintainerId,
    });
    if (!result.ok) throw new Error(result.reason);
  }
}

async function waitingProposal(setup: CurriculumSetup) {
  const authorId = await insertUser(setup.db, "esperando");
  return propose(setup, authorId, {
    file: renameCourse(5, "Ramo en espera"),
    baseRevisionId: (await currentRevision(setup)).id,
  });
}

describe("addMaintainer", () => {
  test("lets a maintainer add another user by username", async () => {
    const setup = await setUpCurriculum();
    await insertUser(setup.db, "colega");

    const result = await addMaintainer(setup.db, {
      curriculumId: setup.curriculumId,
      actorId: setup.maintainerId,
      username: "colega",
    });

    expect(result).toEqual({ ok: true });
    expect(await maintainerNames(setup)).toEqual(["colega", "mantenedora"]);
  });

  test("lets an admin add a maintainer", async () => {
    const setup = await setUpCurriculum();
    const adminId = await insertUser(setup.db, "admin", { isAdmin: true });
    await insertUser(setup.db, "colega");

    const result = await addMaintainer(setup.db, {
      curriculumId: setup.curriculumId,
      actorId: adminId,
      username: "colega",
    });

    expect(result).toEqual({ ok: true });
  });

  test("refuses a user who does not maintain the curriculum", async () => {
    const setup = await setUpCurriculum();
    const outsiderId = await insertUser(setup.db, "ajena");
    await insertUser(setup.db, "colega");

    const result = await addMaintainer(setup.db, {
      curriculumId: setup.curriculumId,
      actorId: outsiderId,
      username: "colega",
    });

    expect(result).toMatchObject({ ok: false });
    expect(await maintainerNames(setup)).toEqual(["mantenedora"]);
  });

  test("refuses an unknown username and a current maintainer", async () => {
    const setup = await setUpCurriculum();
    const request = {
      curriculumId: setup.curriculumId,
      actorId: setup.maintainerId,
    };

    expect(
      await addMaintainer(setup.db, { ...request, username: "nadie" }),
    ).toMatchObject({ ok: false });
    expect(
      await addMaintainer(setup.db, { ...request, username: "mantenedora" }),
    ).toMatchObject({ ok: false });
  });
});

describe("stopMaintaining", () => {
  test("refuses the last maintainer", async () => {
    const setup = await setUpCurriculum();

    const result = await stopMaintaining(setup.db, {
      curriculumId: setup.curriculumId,
      userId: setup.maintainerId,
    });

    expect(result).toMatchObject({ ok: false });
    expect(await maintainerNames(setup)).toEqual(["mantenedora"]);
  });

  test("lets a maintainer leave while another one stays", async () => {
    const setup = await setUpCurriculum();
    await insertUser(setup.db, "colega");
    await addMaintainer(setup.db, {
      curriculumId: setup.curriculumId,
      actorId: setup.maintainerId,
      username: "colega",
    });

    const result = await stopMaintaining(setup.db, {
      curriculumId: setup.curriculumId,
      userId: setup.maintainerId,
    });

    expect(result).toEqual({ ok: true });
    expect(await maintainerNames(setup)).toEqual(["colega"]);
  });
});

describe("replaceMaintainer", () => {
  async function setUpReplacement() {
    const setup = await setUpCurriculum();
    const adminId = await insertUser(setup.db, "admin", { isAdmin: true });
    const requesterId = await insertUser(setup.db, "solicitante");
    await mergeProposals(setup, requesterId, 1);
    const request = {
      curriculumId: setup.curriculumId,
      actorId: adminId,
      maintainerId: setup.maintainerId,
      username: "solicitante",
    };
    return { setup, request };
  }

  test("lets an admin put a user with an approved proposal in place of a maintainer inactive for 60 days", async () => {
    const { setup, request } = await setUpReplacement();
    await waitingProposal(setup);

    const result = await replaceMaintainer(setup.db, request, daysFromNow(61));

    expect(result).toEqual({ ok: true });
    expect(await maintainerNames(setup)).toEqual(["solicitante"]);
  });

  test("refuses while the maintainer has been active in the last 60 days", async () => {
    const { setup, request } = await setUpReplacement();
    await waitingProposal(setup);

    const result = await replaceMaintainer(setup.db, request, daysFromNow(59));

    expect(result).toMatchObject({ ok: false });
    expect(await maintainerNames(setup)).toEqual(["mantenedora"]);
  });

  test("counts a comment on a proposal as activity", async () => {
    const { setup, request } = await setUpReplacement();
    const proposalId = await waitingProposal(setup);
    await commentOnProposal(setup.db, {
      proposalId,
      authorId: setup.maintainerId,
      body: "Lo reviso pronto.",
    });

    const result = await replaceMaintainer(setup.db, request, daysFromNow(59));

    expect(result).toMatchObject({ ok: false });
  });

  test("refuses when no proposal waits", async () => {
    const { setup, request } = await setUpReplacement();

    const result = await replaceMaintainer(setup.db, request, daysFromNow(61));

    expect(result).toMatchObject({ ok: false });
  });

  test("refuses a replacement without an approved proposal in the curriculum", async () => {
    const { setup, request } = await setUpReplacement();
    await waitingProposal(setup);
    await insertUser(setup.db, "recien");

    const result = await replaceMaintainer(
      setup.db,
      { ...request, username: "recien" },
      daysFromNow(61),
    );

    expect(result).toMatchObject({ ok: false });
  });

  test("refuses anyone but an admin", async () => {
    const { setup, request } = await setUpReplacement();
    await waitingProposal(setup);

    const result = await replaceMaintainer(
      setup.db,
      { ...request, actorId: setup.maintainerId },
      daysFromNow(61),
    );

    expect(result).toMatchObject({ ok: false });
    expect(await maintainerNames(setup)).toEqual(["mantenedora"]);
  });
});

describe("listMaintainers", () => {
  test("reports each maintainer's last activity and whether they can be replaced", async () => {
    const setup = await setUpCurriculum();
    await waitingProposal(setup);

    const [listed] = await listMaintainers(
      setup.db,
      setup.curriculumId,
      daysFromNow(61),
    );

    expect(listed?.user.username).toBe("mantenedora");
    expect(listed?.isReplaceable).toBe(true);
    expect(listed?.lastActiveAt.getTime()).toBeLessThanOrEqual(Date.now());
  });
});

describe("listInvitable", () => {
  test("lists the users with three approved proposals who do not maintain the curriculum", async () => {
    const setup = await setUpCurriculum();
    const veteranId = await insertUser(setup.db, "veterana");
    const newcomerId = await insertUser(setup.db, "novata");
    await mergeProposals(setup, veteranId, 3);
    await mergeProposals(setup, newcomerId, 2);

    const invitable = await listInvitable(setup.db, setup.curriculumId);

    expect(invitable.map(({ username }) => username)).toEqual(["veterana"]);
  });
});
