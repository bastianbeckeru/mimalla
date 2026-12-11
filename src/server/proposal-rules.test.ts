import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { importFile } from "@/curriculum/import";
import {
  canApprove,
  communityApprovalDate,
  isCommunityApproved,
  isEligibleReviewer,
  planMerge,
} from "@/server/proposal-rules";
import type { Curriculum } from "@/types/curriculum";

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-12-11T12:00:00Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY);

const veteran = (id: string) => ({
  id,
  createdAt: daysAgo(30),
  hasMergedProposal: false,
});

const approval = (id: string) => ({
  verdict: "approval" as const,
  reviewer: veteran(id),
});

const objection = (id: string) => ({
  verdict: "objection" as const,
  reviewer: veteran(id),
});

type Review = ReturnType<typeof approval> | ReturnType<typeof objection>;

const waiting = (
  reviews: Review[],
  {
    updatedAt = daysAgo(14),
    answeredAt = null,
  }: { updatedAt?: Date; answeredAt?: Date | null } = {},
) => ({
  authorId: "author",
  updatedAt,
  answeredAt,
  reviews,
});

describe("isEligibleReviewer", () => {
  test("counts an account exactly 7 days old", () => {
    expect(
      isEligibleReviewer(
        { id: "u", createdAt: daysAgo(7), hasMergedProposal: false },
        NOW,
      ),
    ).toBe(true);
  });

  test("does not count a newer account without an approved proposal", () => {
    expect(
      isEligibleReviewer(
        { id: "u", createdAt: daysAgo(6.9), hasMergedProposal: false },
        NOW,
      ),
    ).toBe(false);
  });

  test("counts a new account with an approved proposal", () => {
    expect(
      isEligibleReviewer(
        { id: "u", createdAt: daysAgo(1), hasMergedProposal: true },
        NOW,
      ),
    ).toBe(true);
  });
});

describe("isCommunityApproved", () => {
  test("approves after 14 days with two approvals and no objection", () => {
    expect(
      isCommunityApproved(waiting([approval("a"), approval("b")]), NOW),
    ).toBe(true);
  });

  test("waits until 14 days have passed since the last update", () => {
    expect(
      isCommunityApproved(
        waiting([approval("a"), approval("b")], { updatedAt: daysAgo(13.9) }),
        NOW,
      ),
    ).toBe(false);
  });

  test("needs two approvals", () => {
    expect(isCommunityApproved(waiting([approval("a")]), NOW)).toBe(false);
  });

  test("any objection prevents it", () => {
    expect(
      isCommunityApproved(
        waiting([approval("a"), approval("b"), approval("c"), objection("d")]),
        NOW,
      ),
    ).toBe(false);
  });

  test("does not count the author's own approval", () => {
    expect(
      isCommunityApproved(waiting([approval("author"), approval("b")]), NOW),
    ).toBe(false);
  });

  test("does not count approvals from ineligible users", () => {
    const newcomer = {
      verdict: "approval" as const,
      reviewer: { id: "c", createdAt: daysAgo(2), hasMergedProposal: false },
    };
    expect(isCommunityApproved(waiting([approval("a"), newcomer]), NOW)).toBe(
      false,
    );
  });

  test("waits 14 days after a maintainer's last answer", () => {
    expect(
      isCommunityApproved(
        waiting([approval("a"), approval("b")], {
          updatedAt: daysAgo(20),
          answeredAt: daysAgo(10),
        }),
        NOW,
      ),
    ).toBe(false);
  });

  test("dates the approval 14 days after the last update", () => {
    expect(
      communityApprovalDate({ updatedAt: daysAgo(20), answeredAt: null }),
    ).toEqual(daysAgo(6));
  });

  test("dates the approval 14 days after a later answer of a maintainer", () => {
    expect(
      communityApprovalDate({
        updatedAt: daysAgo(20),
        answeredAt: daysAgo(10),
      }),
    ).toEqual(daysAgo(-4));
    expect(
      communityApprovalDate({
        updatedAt: daysAgo(10),
        answeredAt: daysAgo(20),
      }),
    ).toEqual(daysAgo(-4));
  });
});

describe("canApprove", () => {
  const proposal = { authorId: "author" };

  test("a maintainer approves the proposals of others", () => {
    expect(
      canApprove(proposal, { id: "m", isAdmin: false, isMaintainer: true }),
    ).toBe(true);
  });

  test("a maintainer approves their own proposal", () => {
    expect(
      canApprove(proposal, {
        id: "author",
        isAdmin: false,
        isMaintainer: true,
      }),
    ).toBe(true);
  });

  test("an admin approves the proposals of others in any curriculum", () => {
    expect(
      canApprove(proposal, { id: "a", isAdmin: true, isMaintainer: false }),
    ).toBe(true);
  });

  test("an admin does not approve their own proposal in a curriculum they do not maintain", () => {
    expect(
      canApprove(proposal, {
        id: "author",
        isAdmin: true,
        isMaintainer: false,
      }),
    ).toBe(false);
  });

  test("other users do not approve", () => {
    expect(
      canApprove(proposal, { id: "u", isAdmin: false, isMaintainer: false }),
    ).toBe(false);
  });
});

function loadSample(): Curriculum {
  const file = readFileSync(
    path.join(import.meta.dir, "db/sample-curriculums/udp/derecho_2023.malla"),
    "utf8",
  );
  const result = importFile(file);
  if (!result.ok) throw new Error(result.reason);
  return result.draft.curriculum;
}

function withCourseName(curriculum: Curriculum, index: number, name: string) {
  const changed = structuredClone(curriculum);
  const course = changed.courses[index];
  if (!course) throw new Error(`There is no course ${index}`);
  course.name = name;
  return changed;
}

describe("planMerge", () => {
  const base = loadSample();

  test("takes the proposal as is when it starts from the current revision", () => {
    const proposed = withCourseName(base, 0, "Nuevo nombre");

    const plan = planMerge({
      baseRevisionId: "rev_1",
      currentRevisionId: "rev_1",
      base,
      proposed,
      current: base,
    });

    expect(plan).toEqual({ ok: true, curriculum: proposed });
  });

  test("merges changes to different courses when the curriculum moved on", () => {
    const proposed = withCourseName(base, 0, "Del autor");
    const current = withCourseName(base, 1, "Del mantenedor");

    const plan = planMerge({
      baseRevisionId: "rev_1",
      currentRevisionId: "rev_2",
      base,
      proposed,
      current,
    });

    if (!plan.ok) throw new Error("The merge failed");
    expect(plan.curriculum.courses[0]?.name).toBe("Del autor");
    expect(plan.curriculum.courses[1]?.name).toBe("Del mantenedor");
  });

  test("reports a conflict when both sides changed the same field", () => {
    const proposed = withCourseName(base, 0, "Del autor");
    const current = withCourseName(base, 0, "Del mantenedor");
    const courseId = base.courses[0]?.id;

    const plan = planMerge({
      baseRevisionId: "rev_1",
      currentRevisionId: "rev_2",
      base,
      proposed,
      current,
    });

    expect(plan).toMatchObject({
      ok: false,
      reason: "conflicts",
      conflicts: [{ kind: "course", id: courseId, field: "name" }],
    });
  });
});
