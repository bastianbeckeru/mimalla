import { diffCurriculums } from "@/curriculum/revisions";
import type { Course, Curriculum, TermSystem } from "@/types/curriculum";
import type { FieldOf, ItemChange } from "@/types/revision";
import type { Enrollment, TrajectoryContext } from "@/types/trajectory";
import {
  createEnrollments,
  settleEnrollments,
} from "@/utils/trajectory/layout";

const STRUCTURAL_FIELDS = [
  "credits",
  "prerequisiteIds",
  "prerequisiteCredits",
  "duration",
] as const satisfies FieldOf<Course>[];

type StructuralField = (typeof STRUCTURAL_FIELDS)[number];

const isStructural = (field: FieldOf<Course>): field is StructuralField =>
  (STRUCTURAL_FIELDS as readonly FieldOf<Course>[]).includes(field);

export type StructuralChange = Omit<ItemChange<Course>, "fields"> & {
  fields: StructuralField[];
};

export type RevisionUpgrade = {
  kind: "AUTOMATIC" | "CONSENT";
  addedCourses: Course[];
  removedCourses: { course: Course; enrollments: Enrollment[] }[];
  changedCourses: StructuralChange[];
  minorChangeCount: number;
  termSystem: { before: TermSystem; after: TermSystem } | null;
};

export function planRevisionUpgrade(
  before: Curriculum,
  after: Curriculum,
  enrollments: Enrollment[],
): RevisionUpgrade {
  const { courses, areas, tracks } = diffCurriculums(before, after);
  const changedCourses = courses.changed.flatMap(({ fields, ...change }) => {
    const structural = fields.filter(isStructural);
    return structural.length > 0 ? [{ ...change, fields: structural }] : [];
  });
  const minorChangeCount =
    courses.changed.length -
    changedCourses.length +
    [areas, tracks].reduce(
      (count, diff) =>
        count + diff.added.length + diff.removed.length + diff.changed.length,
      0,
    );
  const termSystem =
    before.termSystem === after.termSystem
      ? null
      : { before: before.termSystem, after: after.termSystem };
  const needsConsent =
    termSystem !== null ||
    courses.added.length + courses.removed.length + changedCourses.length > 0;

  return {
    kind: needsConsent ? "CONSENT" : "AUTOMATIC",
    addedCourses: courses.added,
    removedCourses: courses.removed.map((course) => ({
      course,
      enrollments: enrollments.filter(
        (enrollment) => enrollment.courseId === course.id,
      ),
    })),
    changedCourses,
    minorChangeCount,
    termSystem,
  };
}

export function upgradeEnrollments(
  enrollments: Enrollment[],
  {
    entry,
    curriculum,
    upgrade,
  }: TrajectoryContext & { upgrade: RevisionUpgrade },
): Enrollment[] {
  const removedIds = new Set(
    upgrade.removedCourses.map(({ course }) => course.id),
  );
  const kept = enrollments.filter(
    (enrollment) => !removedIds.has(enrollment.courseId),
  );
  const enrolledIds = new Set(kept.map((enrollment) => enrollment.courseId));
  const added = createEnrollments({
    entry,
    curriculum: {
      ...curriculum,
      courses: upgrade.addedCourses.filter(
        (course) => !enrolledIds.has(course.id),
      ),
    },
  });
  return settleEnrollments(
    [...kept, ...added],
    { entry, curriculum },
    kept.map((enrollment) => enrollment.id),
  );
}
