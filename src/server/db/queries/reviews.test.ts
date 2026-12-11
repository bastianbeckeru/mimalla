import { describe, expect, test } from "bun:test";
import {
  proposeChanges,
  updateProposal,
} from "@/server/db/queries/contributions";
import {
  findProposalStart,
  listCurriculumProposals,
} from "@/server/db/queries/proposals";
import {
  approveProposal,
  closeProposal,
  commentOnProposal,
  reviewProposal,
  settleDueProposals,
  settleProposal,
} from "@/server/db/queries/reviews";
import { comment } from "@/server/db/schema";
import {
  type CurriculumSetup,
  currentRevision,
  daysFromNow,
  insertUser,
  propose,
  renameCourse,
  setUpCurriculum,
} from "@/test/proposals";

async function reviseAsMaintainer(setup: CurriculumSetup, file: string) {
  const result = await proposeChanges(setup.db, {
    authorId: setup.maintainerId,
    acceptLicense: true,
    curriculumId: setup.curriculumId,
    baseRevisionId: (await currentRevision(setup)).id,
    file,
    title: "Cambio del mantenedor",
    description: "",
  });
  if (!result.ok || result.outcome !== "revised")
    throw new Error(JSON.stringify(result));
}

async function proposalStatus(setup: CurriculumSetup, proposalId: string) {
  const found = await setup.db.query.proposal.findFirst({
    columns: { status: true, resolvedById: true, mergedRevisionId: true },
    where: { id: proposalId },
  });
  if (!found) throw new Error("No proposal");
  return found;
}

async function courseNames(setup: CurriculumSetup) {
  const { content } = await currentRevision(setup);
  return (content as { courses: { name: string }[] }).courses.map(
    ({ name }) => name,
  );
}

describe("approveProposal", () => {
  test("makes the proposal the current revision, authored by its author", async () => {
    const setup = await setUpCurriculum();
    const authorId = await insertUser(setup.db, "autora");
    const proposalId = await propose(setup, authorId, {
      file: renameCourse(0, "Derecho Romano I"),
      baseRevisionId: setup.firstRevisionId,
    });

    const result = await approveProposal(setup.db, {
      proposalId,
      userId: setup.maintainerId,
    });

    expect(result).toMatchObject({ ok: true });
    const current = await currentRevision(setup);
    expect(current.authorId).toBe(authorId);
    expect(current.parentRevisionId).toBe(setup.firstRevisionId);
    expect(current.message).toBe("Corrige un ramo");
    expect((await courseNames(setup))[0]).toBe("Derecho Romano I");
    expect(await proposalStatus(setup, proposalId)).toEqual({
      status: "merged",
      resolvedById: setup.maintainerId,
      mergedRevisionId: current.id,
    });
  });

  test("merges a proposal from an older revision with the changes made since", async () => {
    const setup = await setUpCurriculum();
    const authorId = await insertUser(setup.db, "autora");
    const proposalId = await propose(setup, authorId, {
      file: renameCourse(0, "Del autor"),
      baseRevisionId: setup.firstRevisionId,
    });
    await reviseAsMaintainer(setup, renameCourse(1, "Del mantenedor"));

    const result = await approveProposal(setup.db, {
      proposalId,
      userId: setup.maintainerId,
    });

    expect(result).toMatchObject({ ok: true });
    const names = await courseNames(setup);
    expect(names.slice(0, 2)).toEqual(["Del autor", "Del mantenedor"]);
  });

  test("refuses a proposal with a conflict until its author updates it", async () => {
    const setup = await setUpCurriculum();
    const authorId = await insertUser(setup.db, "autora");
    const proposalId = await propose(setup, authorId, {
      file: renameCourse(0, "Del autor"),
      baseRevisionId: setup.firstRevisionId,
    });
    await reviseAsMaintainer(setup, renameCourse(0, "Del mantenedor"));
    const before = await currentRevision(setup);

    const result = await approveProposal(setup.db, {
      proposalId,
      userId: setup.maintainerId,
    });

    expect(result).toMatchObject({ ok: false });
    expect((await currentRevision(setup)).id).toBe(before.id);
    expect((await proposalStatus(setup, proposalId)).status).toBe("open");
  });

  test("an admin approves in a curriculum they do not maintain", async () => {
    const setup = await setUpCurriculum();
    const authorId = await insertUser(setup.db, "autora");
    const adminId = await insertUser(setup.db, "admin", { isAdmin: true });
    const proposalId = await propose(setup, authorId, {
      file: renameCourse(0, "Derecho Romano I"),
      baseRevisionId: setup.firstRevisionId,
    });

    const result = await approveProposal(setup.db, {
      proposalId,
      userId: adminId,
    });

    expect(result).toMatchObject({ ok: true });
  });

  test("refuses users who are neither maintainers nor admins", async () => {
    const setup = await setUpCurriculum();
    const authorId = await insertUser(setup.db, "autora");
    const otherId = await insertUser(setup.db, "otra");
    const proposalId = await propose(setup, authorId, {
      file: renameCourse(0, "Derecho Romano I"),
      baseRevisionId: setup.firstRevisionId,
    });

    for (const userId of [authorId, otherId])
      expect(
        await approveProposal(setup.db, { proposalId, userId }),
      ).toMatchObject({ ok: false });
    expect((await currentRevision(setup)).id).toBe(setup.firstRevisionId);
  });

  test("refuses a proposal that is no longer open", async () => {
    const setup = await setUpCurriculum();
    const authorId = await insertUser(setup.db, "autora");
    const proposalId = await propose(setup, authorId, {
      file: renameCourse(0, "Derecho Romano I"),
      baseRevisionId: setup.firstRevisionId,
    });
    await closeProposal(setup.db, { proposalId, userId: authorId });

    const result = await approveProposal(setup.db, {
      proposalId,
      userId: setup.maintainerId,
    });

    expect(result).toMatchObject({ ok: false });
  });
});

describe("closeProposal", () => {
  test("its author or a maintainer closes it, and others cannot", async () => {
    const setup = await setUpCurriculum();
    const authorId = await insertUser(setup.db, "autora");
    const otherId = await insertUser(setup.db, "otra");
    const proposalId = await propose(setup, authorId, {
      file: renameCourse(0, "Derecho Romano I"),
      baseRevisionId: setup.firstRevisionId,
    });

    expect(
      await closeProposal(setup.db, { proposalId, userId: otherId }),
    ).toMatchObject({ ok: false });
    expect(
      await closeProposal(setup.db, {
        proposalId,
        userId: setup.maintainerId,
      }),
    ).toMatchObject({ ok: true });
    expect(await proposalStatus(setup, proposalId)).toMatchObject({
      status: "closed",
      resolvedById: setup.maintainerId,
    });
  });
});

describe("reviewProposal", () => {
  test("its author cannot approve or object to their own proposal", async () => {
    const setup = await setUpCurriculum();
    const authorId = await insertUser(setup.db, "autora");
    const proposalId = await propose(setup, authorId, {
      file: renameCourse(0, "Derecho Romano I"),
      baseRevisionId: setup.firstRevisionId,
    });

    const result = await reviewProposal(setup.db, {
      proposalId,
      reviewerId: authorId,
      verdict: "approval",
    });

    expect(result).toMatchObject({ ok: false });
  });
});

describe("commentOnProposal", () => {
  test("anyone signed in comments on a proposal", async () => {
    const setup = await setUpCurriculum();
    const authorId = await insertUser(setup.db, "autora");
    const proposalId = await propose(setup, authorId, {
      file: renameCourse(0, "Derecho Romano I"),
      baseRevisionId: setup.firstRevisionId,
    });

    const result = await commentOnProposal(setup.db, {
      proposalId,
      authorId: setup.maintainerId,
      body: "¿De dónde sale el nombre?",
    });

    expect(result).toMatchObject({ ok: true });
  });
});

describe("settleProposal", () => {
  async function proposalWithApprovals(approvers: number) {
    const setup = await setUpCurriculum();
    const authorId = await insertUser(setup.db, "autora");
    const proposalId = await propose(setup, authorId, {
      file: renameCourse(0, "Derecho Romano I"),
      baseRevisionId: setup.firstRevisionId,
    });
    for (let index = 0; index < approvers; index++) {
      const reviewerId = await insertUser(setup.db, `revisora${index}`);
      const review = await reviewProposal(setup.db, {
        proposalId,
        reviewerId,
        verdict: "approval",
      });
      if (!review.ok) throw new Error(review.reason);
    }
    return { setup, proposalId, authorId };
  }

  test("approves after 14 days with two approvals and no objection", async () => {
    const { setup, proposalId, authorId } = await proposalWithApprovals(2);

    expect(await settleProposal(setup.db, proposalId, daysFromNow(14))).toBe(
      true,
    );
    expect(await proposalStatus(setup, proposalId)).toMatchObject({
      status: "merged",
      resolvedById: null,
    });
    expect((await currentRevision(setup)).authorId).toBe(authorId);
  });

  test("leaves it open before 14 days", async () => {
    const { setup, proposalId } = await proposalWithApprovals(2);

    expect(await settleProposal(setup.db, proposalId, daysFromNow(13))).toBe(
      false,
    );
    expect((await proposalStatus(setup, proposalId)).status).toBe("open");
  });

  test("an objection keeps it open", async () => {
    const { setup, proposalId } = await proposalWithApprovals(2);
    const objectorId = await insertUser(setup.db, "objetora");
    await reviewProposal(setup.db, {
      proposalId,
      reviewerId: objectorId,
      verdict: "objection",
    });

    expect(await settleProposal(setup.db, proposalId, daysFromNow(14))).toBe(
      false,
    );
  });

  test("approvals from accounts newer than 7 days do not count", async () => {
    const { setup, proposalId } = await proposalWithApprovals(1);
    const newcomerId = await insertUser(setup.db, "nueva", {
      createdAt: daysFromNow(10),
    });
    await reviewProposal(setup.db, {
      proposalId,
      reviewerId: newcomerId,
      verdict: "approval",
    });

    expect(await settleProposal(setup.db, proposalId, daysFromNow(14))).toBe(
      false,
    );
  });

  test("a maintainer's comment restarts the 14 days", async () => {
    const { setup, proposalId } = await proposalWithApprovals(2);
    await setup.db.insert(comment).values({
      proposalId,
      authorId: setup.maintainerId,
      body: "¿De dónde sale el nombre?",
      createdAt: daysFromNow(5),
    });

    expect(await settleProposal(setup.db, proposalId, daysFromNow(18))).toBe(
      false,
    );
    expect(await settleProposal(setup.db, proposalId, daysFromNow(19))).toBe(
      true,
    );
  });

  test("a comment from someone who does not maintain it is no answer", async () => {
    const { setup, proposalId } = await proposalWithApprovals(2);
    await setup.db.insert(comment).values({
      proposalId,
      authorId: await insertUser(setup.db, "curiosa"),
      body: "Me parece bien.",
      createdAt: daysFromNow(5),
    });

    expect(await settleProposal(setup.db, proposalId, daysFromNow(14))).toBe(
      true,
    );
  });

  test("a proposal with a conflict stays open", async () => {
    const { setup, proposalId } = await proposalWithApprovals(2);
    await reviseAsMaintainer(setup, renameCourse(0, "Del mantenedor"));

    expect(await settleProposal(setup.db, proposalId, daysFromNow(14))).toBe(
      false,
    );
    expect((await proposalStatus(setup, proposalId)).status).toBe("open");
  });
});

describe("settleDueProposals", () => {
  async function approveTwice(setup: CurriculumSetup, proposalId: string) {
    for (const name of ["revisora1", "revisora2"])
      await reviewProposal(setup.db, {
        proposalId,
        reviewerId: await insertUser(setup.db, `${name}-${proposalId}`),
        verdict: "approval",
      });
  }

  test("approves the due proposals of a curriculum when they are listed", async () => {
    const setup = await setUpCurriculum();
    const authorId = await insertUser(setup.db, "autora");
    const due = await propose(setup, authorId, {
      file: renameCourse(0, "Derecho Romano I"),
      baseRevisionId: setup.firstRevisionId,
    });
    const unreviewed = await propose(setup, authorId, {
      file: renameCourse(1, "Derecho Civil I"),
      baseRevisionId: setup.firstRevisionId,
    });
    await approveTwice(setup, due);

    const settled = await settleDueProposals(
      setup.db,
      { curriculumId: setup.curriculumId },
      daysFromNow(15),
    );

    expect(settled).toBe(1);
    const listed = await listCurriculumProposals(setup.db, setup.curriculumId);
    expect(
      Object.fromEntries(listed.map(({ id, status }) => [id, status])),
    ).toEqual({ [due]: "merged", [unreviewed]: "open" });
  });

  test("leaves proposals alone before they are due", async () => {
    const setup = await setUpCurriculum();
    const authorId = await insertUser(setup.db, "autora");
    const proposalId = await propose(setup, authorId, {
      file: renameCourse(0, "Derecho Romano I"),
      baseRevisionId: setup.firstRevisionId,
    });
    await approveTwice(setup, proposalId);

    expect(
      await settleDueProposals(setup.db, { authorId }, daysFromNow(13)),
    ).toBe(0);
  });
});

describe("updateProposal", () => {
  async function conflictingProposal() {
    const setup = await setUpCurriculum();
    const authorId = await insertUser(setup.db, "autora");
    const proposalId = await propose(setup, authorId, {
      file: renameCourse(0, "Del autor"),
      baseRevisionId: setup.firstRevisionId,
    });
    await reviseAsMaintainer(setup, renameCourse(0, "Del mantenedor"));
    return { setup, authorId, proposalId };
  }

  test("an updated proposal with its conflict resolved can be approved", async () => {
    const { setup, authorId, proposalId } = await conflictingProposal();
    const start = await findProposalStart(setup.db, { proposalId, authorId });
    if (!start) throw new Error("The proposal has no start");
    expect(start.revisionId).toBe((await currentRevision(setup)).id);

    const updated = await updateProposal(setup.db, {
      proposalId,
      authorId,
      acceptLicense: false,
      baseRevisionId: start.revisionId,
      file: renameCourse(0, "Del autor, de nuevo", start.file),
      title: "",
      description: "",
    });
    expect(updated).toMatchObject({ ok: true });

    expect(
      await approveProposal(setup.db, {
        proposalId,
        userId: setup.maintainerId,
      }),
    ).toMatchObject({ ok: true });
    expect((await courseNames(setup))[0]).toBe("Del autor, de nuevo");
  });

  test("the builder starts an update from the proposal's side of each conflict", async () => {
    const { setup, authorId, proposalId } = await conflictingProposal();

    const start = await findProposalStart(setup.db, { proposalId, authorId });

    const names = JSON.parse(start?.file ?? "{}").courses.map(
      ({ name }: { name: string }) => name,
    );
    expect(names[0]).toBe("Del autor");
  });

  test("only its author starts an update in the builder", async () => {
    const { setup, proposalId } = await conflictingProposal();

    expect(
      await findProposalStart(setup.db, {
        proposalId,
        authorId: setup.maintainerId,
      }),
    ).toBeNull();
  });

  test("only its author updates it", async () => {
    const { setup, proposalId } = await conflictingProposal();

    const result = await updateProposal(setup.db, {
      proposalId,
      authorId: setup.maintainerId,
      acceptLicense: false,
      baseRevisionId: setup.firstRevisionId,
      file: renameCourse(0, "Otro"),
      title: "",
      description: "",
    });

    expect(result).toMatchObject({ ok: false });
  });

  test("an update clears the reviews given before it", async () => {
    const setup = await setUpCurriculum();
    const authorId = await insertUser(setup.db, "autora");
    const proposalId = await propose(setup, authorId, {
      file: renameCourse(0, "Derecho Romano I"),
      baseRevisionId: setup.firstRevisionId,
    });
    for (const name of ["revisora1", "revisora2"])
      await reviewProposal(setup.db, {
        proposalId,
        reviewerId: await insertUser(setup.db, name),
        verdict: "approval",
      });

    await updateProposal(setup.db, {
      proposalId,
      authorId,
      acceptLicense: false,
      baseRevisionId: setup.firstRevisionId,
      file: renameCourse(0, "Derecho Romano"),
      title: "",
      description: "",
    });

    expect(await settleProposal(setup.db, proposalId, daysFromNow(14))).toBe(
      false,
    );
    const reviews = await setup.db.query.proposalReview.findMany({
      where: { proposalId },
    });
    expect(reviews).toEqual([]);
  });
});
