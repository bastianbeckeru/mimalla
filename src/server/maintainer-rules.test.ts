import { describe, expect, test } from "bun:test";
import {
  canAddMaintainer,
  canLeave,
  canStepIn,
  isInvitable,
  isReplaceable,
  lastActiveAt,
} from "@/server/maintainer-rules";

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-12-11T12:00:00Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY);

const idleSince = (days: number) => ({
  maintainingSince: daysAgo(days),
  answeredAt: null,
  commentedAt: null,
  revisedAt: null,
});

describe("lastActiveAt", () => {
  test("is the latest of becoming a maintainer, answering, commenting and revising", () => {
    expect(
      lastActiveAt({
        maintainingSince: daysAgo(300),
        answeredAt: daysAgo(90),
        commentedAt: daysAgo(20),
        revisedAt: daysAgo(70),
      }),
    ).toEqual(daysAgo(20));
  });

  test("is when they became a maintainer if they never did anything", () => {
    expect(lastActiveAt(idleSince(5))).toEqual(daysAgo(5));
  });
});

describe("isReplaceable", () => {
  test("holds after 60 days without activity while proposals wait", () => {
    expect(isReplaceable(idleSince(60), 1, NOW)).toBe(true);
  });

  test("does not hold before 60 days", () => {
    expect(isReplaceable(idleSince(59), 1, NOW)).toBe(false);
  });

  test("does not hold when no proposal waits", () => {
    expect(isReplaceable(idleSince(400), 0, NOW)).toBe(false);
  });

  test("counts a recent comment as activity", () => {
    expect(
      isReplaceable({ ...idleSince(400), commentedAt: daysAgo(10) }, 3, NOW),
    ).toBe(false);
  });
});

describe("canAddMaintainer", () => {
  test("lets maintainers and admins add maintainers", () => {
    expect(canAddMaintainer({ isAdmin: false, isMaintainer: true })).toBe(true);
    expect(canAddMaintainer({ isAdmin: true, isMaintainer: false })).toBe(true);
  });

  test("does not let anyone else add maintainers", () => {
    expect(canAddMaintainer({ isAdmin: false, isMaintainer: false })).toBe(
      false,
    );
  });
});

describe("isInvitable", () => {
  test("holds from three approved proposals in the curriculum", () => {
    expect(isInvitable({ mergedProposals: 3, isMaintainer: false })).toBe(true);
    expect(isInvitable({ mergedProposals: 2, isMaintainer: false })).toBe(
      false,
    );
  });

  test("does not hold for a maintainer", () => {
    expect(isInvitable({ mergedProposals: 5, isMaintainer: true })).toBe(false);
  });
});

describe("canStepIn", () => {
  test("needs an approved proposal in the curriculum", () => {
    expect(canStepIn({ mergedProposals: 1, isMaintainer: false })).toBe(true);
    expect(canStepIn({ mergedProposals: 0, isMaintainer: false })).toBe(false);
  });

  test("does not hold for someone who already maintains it", () => {
    expect(canStepIn({ mergedProposals: 4, isMaintainer: true })).toBe(false);
  });
});

describe("canLeave", () => {
  test("keeps at least one maintainer", () => {
    expect(canLeave(1)).toBe(false);
    expect(canLeave(2)).toBe(true);
  });
});
