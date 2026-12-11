import { describe, expect, test } from "bun:test";
import {
  findCurriculumSummary,
  listRevisions,
} from "@/server/db/queries/history";
import { approveProposal } from "@/server/db/queries/reviews";
import {
  insertUser,
  propose,
  renameCourse,
  setUpCurriculum,
} from "@/test/proposals";

describe("listRevisions", () => {
  test("lists the revisions of a curriculum, newest first, with author and message", async () => {
    const setup = await setUpCurriculum();
    const authorId = await insertUser(setup.db, "autora");
    const proposalId = await propose(setup, authorId, {
      file: renameCourse(0, "Derecho Romano I"),
      baseRevisionId: setup.firstRevisionId,
    });
    await approveProposal(setup.db, {
      proposalId,
      userId: setup.maintainerId,
    });

    const revisions = await listRevisions(setup.db, setup.curriculumId);

    expect(revisions).toMatchObject([
      {
        message: "Corrige un ramo",
        author: { username: "autora" },
        proposalId,
      },
      {
        id: setup.firstRevisionId,
        author: { username: "mantenedora" },
        proposalId: null,
      },
    ]);
  });

  test("lists nothing for a curriculum that does not exist", async () => {
    const setup = await setUpCurriculum();

    expect(await listRevisions(setup.db, "cur_missing1")).toEqual([]);
  });
});

describe("findCurriculumSummary", () => {
  test("names the program, institution, year and maintainers of a curriculum", async () => {
    const setup = await setUpCurriculum();

    expect(
      await findCurriculumSummary(setup.db, setup.curriculumId),
    ).toMatchObject({
      curriculumId: setup.curriculumId,
      path: "udp/derecho/2023",
      programName: "Derecho",
      institutionName: "Universidad Diego Portales",
      effectiveYear: 2023,
      isArchived: false,
      maintainers: [
        { id: setup.maintainerId, username: "mantenedora", image: null },
      ],
    });
    expect(await findCurriculumSummary(setup.db, "cur_missing1")).toBeNull();
  });
});
