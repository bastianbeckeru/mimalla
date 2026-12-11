import { describe, expect, test } from "bun:test";
import { are, crs } from "@/test/ids";
import type { Curriculum } from "@/types/curriculum";
import type { Enrollment } from "@/types/trajectory";
import {
  planRevisionUpgrade,
  upgradeEnrollments,
} from "@/utils/trajectory/revisions";
import {
  course,
  curriculumOf,
  entry,
  layoutOf,
  trajectory,
} from "@/utils/trajectory/test-helpers";

describe("planRevisionUpgrade", () => {
  test("applies a revision that only adds a course code without asking", () => {
    const before = curriculumOf([course(1), course(2)]);
    const after = curriculumOf([{ ...course(1), code: "DER101" }, course(2)]);

    expect(
      planRevisionUpgrade(before, after, trajectory({ "2024-1": [1, 2] })).kind,
    ).toBe("AUTOMATIC");
  });

  test("asks before removing a course, naming the enrollments it would drop", () => {
    const before = curriculumOf([course(1), course(2)]);
    const after = curriculumOf([course(1)]);
    const enrollments = trajectory(
      { "2024-1": [1, 2], "2024-3": [2] },
      { 2: "FAILED" },
    );

    const upgrade = planRevisionUpgrade(before, after, enrollments);

    expect(upgrade.kind).toBe("CONSENT");
    expect(upgrade.removedCourses).toEqual([
      {
        course: course(2),
        enrollments: enrollments.filter((e) => e.courseId === crs(2)),
      },
    ]);
  });

  test("asks before adding a course", () => {
    const before = curriculumOf([course(1)]);
    const after = curriculumOf([course(1), course(2)]);

    const upgrade = planRevisionUpgrade(
      before,
      after,
      trajectory({ "2024-1": [1] }),
    );

    expect(upgrade.kind).toBe("CONSENT");
    expect(upgrade.addedCourses).toEqual([course(2)]);
  });

  test("asks when the credits, prerequisites or duration of a course change", () => {
    const before = curriculumOf([course(1), course(2), course(3), course(4)]);
    const after = curriculumOf([
      course(1, { credits: 8 }),
      course(2, { prerequisiteIds: [crs(1)] }),
      { ...course(3), prerequisiteCredits: 60 },
      course(4, { duration: 2 }),
    ]);

    const upgrade = planRevisionUpgrade(before, after, []);

    expect(upgrade.kind).toBe("CONSENT");
    expect(
      upgrade.changedCourses.map(({ after, fields }) => [after.id, fields]),
    ).toEqual([
      [crs(1), ["credits"]],
      [crs(2), ["prerequisiteIds"]],
      [crs(3), ["prerequisiteCredits"]],
      [crs(4), ["duration"]],
    ]);
  });

  test("applies names, codes, areas, tracks and slots without asking, and counts them", () => {
    const before = curriculumOf([course(1), course(2)]);
    const after: Curriculum = {
      ...curriculumOf([
        { ...course(1), name: "Derecho Romano", code: "" },
        course(2, { slots: [{ programYear: 2, term: 1, position: 1 }] }),
      ]),
      versionName: "v2",
      areas: [{ id: are(1), name: "Área", color: "#ffffff" }],
    };

    const upgrade = planRevisionUpgrade(before, after, []);

    expect(upgrade).toMatchObject({
      kind: "AUTOMATIC",
      changedCourses: [],
      minorChangeCount: 3,
    });
  });

  test("asks when the term system changes", () => {
    const before = curriculumOf([course(1)]);
    const after: Curriculum = { ...before, termSystem: "trimester" };

    expect(planRevisionUpgrade(before, after, [])).toMatchObject({
      kind: "CONSENT",
      termSystem: { before: "semester", after: "trimester" },
    });
  });
});

describe("upgradeEnrollments", () => {
  const slot = (programYear: number, term: number, position: number) => ({
    programYear,
    term,
    position,
  });

  function upgrade(
    before: ReturnType<typeof curriculumOf>,
    after: ReturnType<typeof curriculumOf>,
    enrollments: Enrollment[],
  ) {
    return upgradeEnrollments(enrollments, {
      entry,
      curriculum: after,
      upgrade: planRevisionUpgrade(before, after, enrollments),
    });
  }

  test("keeps the period, status and grades of every enrollment of a course that stays", () => {
    const before = curriculumOf([course(1), course(2)]);
    const after = curriculumOf([course(1, { credits: 8 }), course(2)]);
    const graded: Enrollment = {
      id: "e1",
      courseId: crs(1),
      year: 2025,
      term: 3,
      position: 1,
      status: "APPROVED",
      courseGrade: 5.5,
      assessments: [
        { kind: "SINGLE", id: "a1", name: "Examen", weight: null, grade: 5.5 },
      ],
    };
    const failed: Enrollment = {
      id: "e2",
      courseId: crs(2),
      year: 2024,
      term: 1,
      position: 1,
      status: "FAILED",
    };

    expect(upgrade(before, after, [graded, failed])).toEqual([graded, failed]);
  });

  test("places an added course pending in the period of its slot, below the enrollments already there", () => {
    const before = curriculumOf([course(1, { slots: [slot(1, 1, 1)] })]);
    const after = curriculumOf([
      course(1, { slots: [slot(1, 1, 1)] }),
      course(2, { slots: [slot(2, 1, 1)] }),
    ]);
    const enrollments = trajectory({ "2024-1": [1], "2025-1": [1] });

    const upgraded = upgrade(before, after, enrollments);

    expect(layoutOf(upgraded)).toEqual({
      "2024-1": [1],
      "2025-1": [1, 2],
    });
    expect(upgraded.find((e) => e.courseId === crs(2))?.status).toBe("PENDING");
  });

  test("does not add a course the trajectory already has", () => {
    const before = curriculumOf([course(1, { slots: [slot(1, 1, 1)] })]);
    const after = curriculumOf([
      course(1, { slots: [slot(1, 1, 1)] }),
      course(2, { slots: [slot(1, 1, 2)] }),
    ]);
    const enrollments = trajectory({ "2024-1": [1], "2024-3": [2] });

    expect(layoutOf(upgrade(before, after, enrollments))).toEqual({
      "2024-1": [1],
      "2024-3": [2],
    });
  });

  test("drops the enrollments of a removed course", () => {
    const before = curriculumOf([course(1), course(2)]);
    const after = curriculumOf([course(1)]);
    const enrollments = trajectory({ "2024-1": [1, 2], "2024-3": [2] });

    expect(layoutOf(upgrade(before, after, enrollments))).toEqual({
      "2024-1": [1],
    });
  });
});
