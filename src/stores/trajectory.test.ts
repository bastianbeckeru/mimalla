import { describe, expect, test } from "bun:test";
import legacyCourseIds from "@/stores/legacy-course-ids.json";
import { migrateTrajectoryState } from "@/stores/trajectory";
import type { CourseId } from "@/types/curriculum";
import type { Trajectory } from "@/types/trajectory";
import { DEFAULT_GRADING_SCALE } from "@/utils/grades";

function legacyId(curriculumPath: string, courseId: number) {
  const ids: Record<string, Record<string, string>> = legacyCourseIds;
  return ids[curriculumPath]?.[courseId] as CourseId;
}

describe("migrateTrajectoryState", () => {
  test("renames the fields of a version 1 trajectory already in calendar years", () => {
    const state = migrateTrajectoryState(
      {
        curriculums: [
          {
            id: "t1",
            path: "udp/psicologia/2020",
            year: 2024,
            term: 1,
            enrolledCourses: [
              {
                id: "e1",
                courseId: 10,
                year: 2025,
                term: 1,
                position: 2,
                status: "APPROVED",
              },
            ],
          },
        ],
        activeCurriculumId: "t1",
      },
      1,
    );

    expect(state).toEqual({
      trajectories: [
        {
          id: "t1",
          curriculumPath: "udp/psicologia/2020",
          entry: { year: 2024, term: 1 },
          revisionId: null,
          gradingScale: DEFAULT_GRADING_SCALE,
          enrollments: [
            {
              id: "e1",
              courseId: legacyId("udp/psicologia/2020", 10),
              year: 2025,
              term: 1,
              position: 2,
              status: "APPROVED",
            },
          ],
        },
      ],
      activeTrajectoryId: "t1",
    });
  });

  test("moves a version 1 trajectory to calendar years and the current second semester term", () => {
    const state = migrateTrajectoryState(
      {
        curriculums: [
          {
            id: "t1",
            path: "udp/psicologia/2020",
            year: 2023,
            term: 2,
            enrolledCourses: [
              {
                id: "e1",
                courseId: 10,
                year: 1,
                term: 1,
                position: 1,
                status: "APPROVED",
              },
              {
                id: "e2",
                courseId: 11,
                year: 3,
                term: 3,
                position: 1,
                status: "PENDING",
              },
              {
                id: "e3",
                courseId: 12,
                year: 2024,
                term: 1,
                position: 2,
                status: "PENDING",
              },
            ],
          },
        ],
        activeCurriculumId: null,
      },
      1,
    );

    const [trajectory] = state.trajectories;
    expect(trajectory?.entry).toEqual({ year: 2023, term: 3 });
    expect(
      trajectory?.enrollments.map((e) => ({ id: e.id, year: e.year })),
    ).toEqual([
      { id: "e1", year: 2023 },
      { id: "e2", year: 2025 },
      { id: "e3", year: 2024 },
    ]);
  });

  test("activates the first trajectory when a version 1 state has none active", () => {
    const state = migrateTrajectoryState(
      {
        curriculums: [
          { id: "t1", path: "a/b", year: 2024, term: 1, enrolledCourses: [] },
          { id: "t2", path: "a/c", year: 2024, term: 1, enrolledCourses: [] },
        ],
        activeCurriculumId: null,
      },
      1,
    );

    expect(state.activeTrajectoryId).toBe("t1");
  });

  test("points a version 2 trajectory to the curriculum file it was made from", () => {
    const state = migrateTrajectoryState(
      {
        trajectories: [
          {
            id: "t1",
            curriculumPath: "udp/derecho",
            entry: { year: 2024, term: 1 },
            enrollments: [
              {
                id: "e1",
                courseId: 177,
                year: 2024,
                term: 1,
                position: 1,
                status: "APPROVED",
              },
              {
                id: "e2",
                courseId: 999_999,
                year: 2024,
                term: 1,
                position: 2,
                status: "PENDING",
              },
            ],
          },
        ],
        activeTrajectoryId: "t1",
      },
      2,
    );

    expect(state.trajectories).toEqual([
      {
        id: "t1",
        curriculumPath: "udp/derecho/2023",
        revisionId: null,
        entry: { year: 2024, term: 1 },
        gradingScale: DEFAULT_GRADING_SCALE,
        enrollments: [
          {
            id: "e1",
            courseId: legacyId("udp/derecho/2023", 1),
            year: 2024,
            term: 1,
            position: 1,
            status: "APPROVED",
          },
        ],
      },
    ]);
  });

  test("keeps a version 2 trajectory whose program has no curriculum file", () => {
    const trajectory = {
      id: "t1",
      curriculumPath: "udp/diseno",
      entry: { year: 2024, term: 1 },
      enrollments: [],
    };

    expect(
      migrateTrajectoryState(
        { trajectories: [trajectory], activeTrajectoryId: "t1" },
        2,
      ).trajectories,
    ).toEqual([
      { ...trajectory, gradingScale: DEFAULT_GRADING_SCALE, revisionId: null },
    ]);
  });

  test("gives a version 3 trajectory the default grading scale", () => {
    const trajectory = {
      id: "t1",
      curriculumPath: "udp/derecho/2023",
      entry: { year: 2024, term: 1 },
      enrollments: [],
    };

    expect(
      migrateTrajectoryState(
        { trajectories: [trajectory], activeTrajectoryId: "t1" },
        3,
      ).trajectories,
    ).toEqual([
      { ...trajectory, gradingScale: DEFAULT_GRADING_SCALE, revisionId: null },
    ]);
  });

  test("keeps the grading scale of a version 4 trajectory", () => {
    const trajectory = {
      id: "t1",
      curriculumPath: "udp/derecho/2023",
      entry: { year: 2024, term: 1 },
      gradingScale: { min: 1, max: 7, passing: 4.5 },
      enrollments: [],
    };

    expect(
      migrateTrajectoryState(
        { trajectories: [trajectory], activeTrajectoryId: "t1" },
        4,
      ).trajectories,
    ).toEqual([{ ...trajectory, revisionId: null }]);
  });

  test("gives the enrollments of a version 4 trajectory the stable ids of its courses", () => {
    const state = migrateTrajectoryState(
      {
        trajectories: [
          {
            id: "t1",
            curriculumPath: "udp/derecho/2023",
            entry: { year: 2024, term: 1 },
            gradingScale: DEFAULT_GRADING_SCALE,
            enrollments: [
              {
                id: "e1",
                courseId: 1,
                year: 2024,
                term: 1,
                position: 1,
                status: "APPROVED",
              },
              {
                id: "e2",
                courseId: 999,
                year: 2024,
                term: 1,
                position: 2,
                status: "PENDING",
              },
            ],
          },
        ],
        activeTrajectoryId: "t1",
      },
      4,
    );

    expect(state.trajectories[0]?.enrollments).toEqual([
      {
        id: "e1",
        courseId: legacyId("udp/derecho/2023", 1),
        year: 2024,
        term: 1,
        position: 1,
        status: "APPROVED",
      },
    ]);
  });

  test("keeps the enrollments of a version 5 trajectory and matches it to the first revision of its curriculum", () => {
    const trajectory: Omit<Trajectory, "revisionId"> = {
      id: "t1",
      curriculumPath: "udp/derecho/2023",
      entry: { year: 2024, term: 1 },
      gradingScale: DEFAULT_GRADING_SCALE,
      enrollments: [
        {
          id: "e1",
          courseId: "crs_k3T9xQ2a",
          year: 2024,
          term: 1,
          position: 1,
          status: "APPROVED",
        },
      ],
    };

    expect(
      migrateTrajectoryState(
        { trajectories: [trajectory], activeTrajectoryId: "t1" },
        5,
      ).trajectories,
    ).toEqual([{ ...trajectory, revisionId: null }]);
  });

  test("keeps the revision of a version 6 trajectory", () => {
    const trajectory: Trajectory = {
      id: "t1",
      curriculumPath: "udp/derecho/2023",
      revisionId: "rev_0123456789abcdef",
      entry: { year: 2024, term: 1 },
      gradingScale: DEFAULT_GRADING_SCALE,
      enrollments: [],
    };

    expect(
      migrateTrajectoryState(
        { trajectories: [trajectory], activeTrajectoryId: "t1" },
        6,
      ).trajectories,
    ).toEqual([trajectory]);
  });
});
