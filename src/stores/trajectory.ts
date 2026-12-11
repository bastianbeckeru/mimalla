import { nanoid } from "nanoid";
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import legacyCourseIds from "@/stores/legacy-course-ids.json";
import { LEGACY_CURRICULUMS } from "@/stores/legacy-curriculums";
import type { CourseId } from "@/types/curriculum";
import type {
  BaseCurriculum,
  Enrollment,
  Entry,
  ImportedContent,
  Trajectory,
  TrajectoryContent,
} from "@/types/trajectory";
import { getCurriculumPath } from "@/utils/curriculum";
import { DEFAULT_GRADING_SCALE } from "@/utils/grades";
import { createEnrollments } from "@/utils/trajectory/layout";

type TrajectoryState = {
  trajectories: Trajectory[];
  activeTrajectoryId: string | null;
};

type TrajectoryActions = {
  addTrajectory: (trajectory: BaseCurriculum & { entry: Entry }) => void;
  addImportedTrajectory: (trajectory: ImportedTrajectory) => void;
  replaceActiveTrajectory: (content: ImportedContent) => void;
  removeActiveTrajectory: () => void;
  updateActiveTrajectory: (content: TrajectoryContent) => void;
  moveToRevision: (move: {
    trajectoryId: string;
    revisionId: string;
    enrollments?: Enrollment[];
  }) => void;
};

type ImportedTrajectory = Pick<Trajectory, "curriculumPath" | "revisionId"> &
  ImportedContent;

// Before version 4, trajectories had no grading scale, before version 5
// enrollments referenced courses by the number the curriculum file gave them,
// and before version 6 trajectories had no revision.
type PersistedTrajectory = Omit<
  Trajectory,
  "gradingScale" | "enrollments" | "revisionId"
> &
  Partial<Pick<Trajectory, "gradingScale" | "revisionId">> & {
    enrollments: (Omit<Enrollment, "courseId"> & { courseId: number })[];
  };

// The stable id each course got when the catalog's curriculum files moved to
// version 2, by curriculum path and the course's number in version 1.
const LEGACY_COURSE_IDS: Record<string, Record<string, CourseId> | undefined> =
  legacyCourseIds as Record<string, Record<string, CourseId>>;

type PersistedStateV1 = {
  curriculums: {
    id: string;
    path: string;
    year: number;
    term: number;
    enrolledCourses: PersistedTrajectory["enrollments"];
  }[];
  activeCurriculumId: string | null;
};

function migrateFromV1(state: PersistedStateV1): {
  trajectories: PersistedTrajectory[];
  activeTrajectoryId: string | null;
} {
  return {
    trajectories: state.curriculums.map((curriculum) => ({
      id: curriculum.id,
      curriculumPath: curriculum.path,
      entry: {
        year: curriculum.year,
        term: curriculum.term === 2 ? 3 : curriculum.term,
      },
      enrollments: curriculum.enrolledCourses.map((enrollment) =>
        enrollment.year < curriculum.year
          ? { ...enrollment, year: curriculum.year + enrollment.year - 1 }
          : enrollment,
      ),
    })),
    activeTrajectoryId:
      state.activeCurriculumId ?? state.curriculums[0]?.id ?? null,
  };
}

function migrateToCurriculumFile(
  trajectory: PersistedTrajectory,
): PersistedTrajectory {
  const legacy = LEGACY_CURRICULUMS[trajectory.curriculumPath];
  if (!legacy) return trajectory;

  return {
    ...trajectory,
    curriculumPath: getCurriculumPath(
      trajectory.curriculumPath,
      legacy.effectiveYear,
    ),
    enrollments: trajectory.enrollments.flatMap((enrollment) => {
      const courseId = legacy.courseIds[enrollment.courseId];
      return courseId === undefined ? [] : [{ ...enrollment, courseId }];
    }),
  };
}

function migrateToStableCourseIds({
  enrollments,
  ...trajectory
}: PersistedTrajectory): Omit<Trajectory, "gradingScale" | "revisionId"> &
  Partial<Pick<Trajectory, "gradingScale" | "revisionId">> {
  const courseIds = LEGACY_COURSE_IDS[trajectory.curriculumPath] ?? {};
  return {
    ...trajectory,
    enrollments: enrollments.flatMap((enrollment) => {
      const courseId = courseIds[enrollment.courseId];
      return courseId === undefined ? [] : [{ ...enrollment, courseId }];
    }),
  };
}

export function migrateTrajectoryState(
  persistedState: unknown,
  version: number,
): TrajectoryState {
  const state =
    version < 2
      ? migrateFromV1(persistedState as PersistedStateV1)
      : (persistedState as {
          trajectories: PersistedTrajectory[];
          activeTrajectoryId: string | null;
        });

  return {
    ...state,
    trajectories: state.trajectories.map((trajectory) => ({
      gradingScale: DEFAULT_GRADING_SCALE,
      revisionId: null,
      ...(version < 5
        ? migrateToStableCourseIds(migrateToCurriculumFile(trajectory))
        : (trajectory as unknown as Trajectory)),
    })),
  };
}

export const useTrajectoryStore = create<TrajectoryState & TrajectoryActions>()(
  persist(
    (set) => ({
      trajectories: [],
      activeTrajectoryId: null,

      addTrajectory: ({ curriculumPath, revisionId, entry, curriculum }) =>
        set((state) => {
          const trajectory = {
            id: nanoid(),
            curriculumPath,
            revisionId,
            entry,
            gradingScale: DEFAULT_GRADING_SCALE,
            enrollments: createEnrollments({ entry, curriculum }),
          };

          return {
            trajectories: [...state.trajectories, trajectory],
            activeTrajectoryId: trajectory.id,
          };
        }),

      addImportedTrajectory: (imported) =>
        set((state) => {
          const trajectory = { id: nanoid(), ...imported };
          return {
            trajectories: [...state.trajectories, trajectory],
            activeTrajectoryId: trajectory.id,
          };
        }),
      replaceActiveTrajectory: (imported) =>
        set((state) => {
          const id = nanoid();
          return {
            trajectories: state.trajectories.map((t) =>
              t.id === state.activeTrajectoryId ? { ...t, ...imported, id } : t,
            ),
            activeTrajectoryId: id,
          };
        }),

      removeActiveTrajectory: () =>
        set((state) => {
          const trajectories = state.trajectories.filter(
            (t) => t.id !== state.activeTrajectoryId,
          );

          return {
            trajectories,
            activeTrajectoryId: trajectories[0]?.id ?? null,
          };
        }),

      updateActiveTrajectory: (content) =>
        set((state) => ({
          trajectories: state.trajectories.map((t) =>
            t.id === state.activeTrajectoryId ? { ...t, ...content } : t,
          ),
        })),

      moveToRevision: ({ trajectoryId, revisionId, enrollments }) =>
        set((state) => ({
          trajectories: state.trajectories.map((t) =>
            t.id === trajectoryId
              ? { ...t, revisionId, enrollments: enrollments ?? t.enrollments }
              : t,
          ),
        })),
    }),
    {
      name: "curriculum-storage",
      version: 6,
      migrate: migrateTrajectoryState,
    },
  ),
);

export function getActiveTrajectory() {
  const { trajectories, activeTrajectoryId } = useTrajectoryStore.getState();
  return trajectories.find((t) => t.id === activeTrajectoryId);
}

export function useActiveTrajectory() {
  return useTrajectoryStore((state) =>
    state.trajectories.find((t) => t.id === state.activeTrajectoryId),
  );
}

export function useHasHydrated() {
  return useSyncExternalStore(
    (onChange) => useTrajectoryStore.persist.onFinishHydration(onChange),
    () => useTrajectoryStore.persist.hasHydrated(),
    () => false,
  );
}
