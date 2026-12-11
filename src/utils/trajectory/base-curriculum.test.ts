import { describe, expect, test } from "bun:test";
import type { Curriculum } from "@/types/curriculum";
import {
  loadBaseCurriculum,
  type RevisionSource,
} from "@/utils/trajectory/base-curriculum";
import {
  course,
  curriculumOf,
  trajectory,
} from "@/utils/trajectory/test-helpers";

const PATH = "udp/derecho/2023";

function sourceOf(
  revisions: Record<string, Curriculum>,
  current: { revisionId: string; firstRevisionId: string } | null,
): RevisionSource {
  const revision = async (revisionId: string) => {
    const found = revisions[revisionId];
    if (!found) throw new Error(`Missing ${revisionId}`);
    return found;
  };
  return {
    revision,
    current: async () =>
      current && { ...current, curriculum: await revision(current.revisionId) },
  };
}

const first = curriculumOf([course(1), course(2)]);
const enrollments = trajectory({ "2024-1": [1, 2] });

describe("loadBaseCurriculum", () => {
  test("opens a trajectory made before revisions on the first revision of its curriculum", async () => {
    const source = sourceOf(
      { rev_1: first },
      { revisionId: "rev_1", firstRevisionId: "rev_1" },
    );

    expect(
      await loadBaseCurriculum(
        { curriculumPath: PATH, revisionId: null, enrollments },
        source,
      ),
    ).toEqual({ revisionId: "rev_1", curriculum: first, newer: null });
  });

  test("moves a trajectory to a newer revision that only adds a course code", async () => {
    const coded = curriculumOf([{ ...course(1), code: "DER101" }, course(2)]);
    const source = sourceOf(
      { rev_1: first, rev_2: coded },
      { revisionId: "rev_2", firstRevisionId: "rev_1" },
    );

    expect(
      await loadBaseCurriculum(
        { curriculumPath: PATH, revisionId: null, enrollments },
        source,
      ),
    ).toEqual({ revisionId: "rev_2", curriculum: coded, newer: null });
  });

  test("keeps the trajectory on its revision and offers a newer one that removes a course", async () => {
    const removed = curriculumOf([course(1)]);
    const source = sourceOf(
      { rev_1: first, rev_2: removed },
      { revisionId: "rev_2", firstRevisionId: "rev_1" },
    );

    const loaded = await loadBaseCurriculum(
      { curriculumPath: PATH, revisionId: "rev_1", enrollments },
      source,
    );

    expect(loaded).toMatchObject({
      revisionId: "rev_1",
      curriculum: first,
      newer: {
        revisionId: "rev_2",
        curriculum: removed,
        upgrade: { kind: "CONSENT" },
      },
    });
  });

  test("opens the revision of a trajectory whose curriculum is no longer listed", async () => {
    const source = sourceOf({ rev_1: first }, null);

    expect(
      await loadBaseCurriculum(
        { curriculumPath: PATH, revisionId: "rev_1", enrollments },
        source,
      ),
    ).toEqual({ revisionId: "rev_1", curriculum: first, newer: null });
  });
});
