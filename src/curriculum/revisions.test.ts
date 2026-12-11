import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { importFile } from "@/curriculum/import";
import { diffCurriculums, mergeCurriculums } from "@/curriculum/revisions";
import { are, crs } from "@/test/ids";
import type { Course, Curriculum } from "@/types/curriculum";

const SAMPLES = path.join(import.meta.dir, "../server/db/sample-curriculums");

function nth<T>(items: T[], index: number) {
  const item = items[index];
  if (item === undefined) throw new Error(`There is no item ${index}`);
  return item;
}

function loadSampleCurriculum(file: string): Curriculum {
  const result = importFile(readFileSync(path.join(SAMPLES, file), "utf8"));
  if (!result.ok) throw new Error(result.reason);
  return result.draft.curriculum;
}

describe("diffCurriculums", () => {
  test("finds no change between a revision and itself", () => {
    const curriculum = loadSampleCurriculum("udp/derecho_2023.malla");

    const diff = diffCurriculums(curriculum, structuredClone(curriculum));

    expect(diff).toEqual({
      courses: { added: [], removed: [], changed: [] },
      areas: { added: [], removed: [], changed: [] },
      tracks: { added: [], removed: [], changed: [] },
    });
  });

  test("reports only the slot change of a moved course", () => {
    const before = loadSampleCurriculum("udp/derecho_2023.malla");
    const after = structuredClone(before);
    const moved = after.courses[0];
    if (!moved) throw new Error("The curriculum has no courses");
    moved.slots = [{ programYear: 5, term: 3, position: 9 }];

    const diff = diffCurriculums(before, after);

    expect(diff.courses.added).toEqual([]);
    expect(diff.courses.removed).toEqual([]);
    expect(diff.courses.changed).toEqual([
      { before: nth(before.courses, 0), after: moved, fields: ["slots"] },
    ]);
    expect(diff.areas.changed).toEqual([]);
    expect(diff.tracks.changed).toEqual([]);
  });

  test("ignores the order of slots, tracks and prerequisites", () => {
    const before = loadSampleCurriculum("uch/quimica-y-farmacia_2025.malla");
    const course = before.courses.find(
      ({ prerequisiteIds }) => prerequisiteIds.length > 1,
    );
    if (!course) throw new Error("No course has two prerequisites");
    course.trackIds = [...before.tracks.map(({ id }) => id)];
    course.slots.push({ programYear: 5, term: 3, position: 9 });
    const after = structuredClone(before);
    const reordered = after.courses.find(({ id }) => id === course.id);
    reordered?.prerequisiteIds.reverse();
    reordered?.trackIds.reverse();
    reordered?.slots.reverse();

    expect(diffCurriculums(before, after).courses.changed).toEqual([]);
  });

  test("lists added, removed and changed courses, areas and tracks", () => {
    const before = loadSampleCurriculum("uch/quimica-y-farmacia_2025.malla");
    const after = structuredClone(before);
    const [removedCourse, renamedCourse] = after.courses.splice(0, 2);
    const [removedTrack, renamedTrack] = after.tracks.splice(0, 2);
    const area = after.areas[0];
    if (
      !removedCourse ||
      !renamedCourse ||
      !removedTrack ||
      !renamedTrack ||
      !area
    )
      throw new Error("The curriculum is too small");
    renamedCourse.name = "Química General Avanzada";
    renamedCourse.credits += 1;
    renamedTrack.name = "Licenciatura en Química";
    area.color = "#123456";
    const addedCourse = { ...renamedCourse, id: crs(1), name: "Seminario" };
    after.courses.push(renamedCourse, addedCourse);
    after.tracks.push(renamedTrack);
    const addedArea = {
      id: are(1),
      name: "Electivos",
      color: "#654321",
    } as const;
    after.areas.push(addedArea);

    const diff = diffCurriculums(before, after);

    expect(diff.courses.added).toEqual([addedCourse]);
    expect(diff.courses.removed).toEqual([removedCourse]);
    expect(diff.courses.changed).toEqual([
      {
        before: nth(before.courses, 1),
        after: renamedCourse,
        fields: ["name", "credits"],
      },
    ]);
    expect(diff.areas).toEqual({
      added: [addedArea],
      removed: [],
      changed: [
        { before: nth(before.areas, 0), after: area, fields: ["color"] },
      ],
    });
    expect(diff.tracks).toEqual({
      added: [],
      removed: [removedTrack],
      changed: [
        {
          before: nth(before.tracks, 1),
          after: renamedTrack,
          fields: ["name"],
        },
      ],
    });
  });
});

function freeSlot(curriculum: Curriculum, programYear: number, term: number) {
  const positions = curriculum.courses.flatMap((course) =>
    course.slots
      .filter((slot) => slot.programYear === programYear && slot.term === term)
      .map((slot) => slot.position),
  );
  return { programYear, term, position: Math.max(0, ...positions) + 1 };
}

function editCourse(
  curriculum: Curriculum,
  index: number,
  edit: (course: Course) => void,
) {
  const edited = structuredClone(curriculum);
  edit(nth(edited.courses, index));
  return edited;
}

describe("mergeCurriculums", () => {
  const base = loadSampleCurriculum(
    "udp/ingenieria-civil-industrial_2026.malla",
  );

  test("merges changes to different courses", () => {
    const ours = editCourse(base, 0, (course) => {
      course.code = "CIT1000";
    });
    const movedTo = freeSlot(base, 1, 1);
    const theirs = editCourse(base, 1, (course) => {
      course.slots = [movedTo];
    });

    const result = mergeCurriculums({ base, ours, theirs });

    if (!result.ok) throw new Error(JSON.stringify(result));
    expect(nth(result.curriculum.courses, 0).code).toBe("CIT1000");
    expect(nth(result.curriculum.courses, 1).slots).toEqual([movedTo]);
    expect(
      diffCurriculums(base, result.curriculum).courses.changed,
    ).toHaveLength(2);
  });

  test("merges changes to different fields of one course", () => {
    const ours = editCourse(base, 0, (course) => {
      course.name = "Cálculo I";
    });
    const theirs = editCourse(base, 0, (course) => {
      course.credits = 8;
    });

    const result = mergeCurriculums({ base, ours, theirs });

    if (!result.ok) throw new Error(JSON.stringify(result));
    expect(nth(result.curriculum.courses, 0)).toEqual({
      ...nth(base.courses, 0),
      name: "Cálculo I",
      credits: 8,
    });
  });

  test("reports a conflict when both sides change the same field", () => {
    const ours = editCourse(base, 0, (course) => {
      course.name = "Cálculo I";
    });
    const theirs = editCourse(base, 0, (course) => {
      course.name = "Cálculo Diferencial";
      course.credits = 8;
    });

    expect(mergeCurriculums({ base, ours, theirs })).toMatchObject({
      ok: false,
      reason: "conflicts",
      conflicts: [
        { kind: "course", id: nth(base.courses, 0).id, field: "name" },
      ],
    });
  });

  test("keeps our side of each conflict in the curriculum it offers to resolve them", () => {
    const ours = editCourse(base, 0, (course) => {
      course.name = "Cálculo I";
    });
    const theirs = editCourse(base, 0, (course) => {
      course.name = "Cálculo Diferencial";
      course.credits = 8;
    });

    const result = mergeCurriculums({ base, ours, theirs });

    if (result.ok || result.reason !== "conflicts")
      throw new Error(JSON.stringify(result));
    expect(nth(result.oursOnConflict.courses, 0)).toEqual({
      ...nth(base.courses, 0),
      name: "Cálculo I",
      credits: 8,
    });
  });

  test("accepts the same change made on both sides", () => {
    const rename = (course: Course) => {
      course.name = "Cálculo I";
    };

    const result = mergeCurriculums({
      base,
      ours: editCourse(base, 0, rename),
      theirs: editCourse(base, 0, rename),
    });

    if (!result.ok) throw new Error(JSON.stringify(result));
    expect(nth(result.curriculum.courses, 0).name).toBe("Cálculo I");
  });

  test("keeps what each side adds", () => {
    const ours = structuredClone(base);
    const theirs = structuredClone(base);
    const newYear = Math.max(...base.periods.map((p) => p.programYear)) + 1;
    const ourCourse = {
      ...nth(base.courses, 0),
      id: crs(1),
      name: "Taller",
      code: "TAL1",
      prerequisiteIds: [],
      slots: [freeSlot(base, 1, 1)],
    };
    const theirCourse = {
      ...nth(base.courses, 0),
      id: crs(2),
      name: "Tesis",
      code: "TES1",
      prerequisiteIds: [],
      slots: [{ programYear: newYear, term: 1, position: 1 }],
    };
    const theirArea = {
      id: are(1),
      name: "Electivos",
      color: "#654321",
    } as const;
    ours.courses.push(ourCourse);
    theirs.courses.push(theirCourse);
    theirs.areas.push(theirArea);
    theirs.periods.push({ programYear: newYear, term: 1 });

    const result = mergeCurriculums({ base, ours, theirs });

    if (!result.ok) throw new Error(JSON.stringify(result));
    const diff = diffCurriculums(base, result.curriculum);
    expect(diff.courses.added).toEqual([ourCourse, theirCourse]);
    expect(diff.areas.added).toEqual([theirArea]);
    expect(result.curriculum.periods).toEqual(theirs.periods);
  });

  test("removes a course that one side removes and the other leaves as is", () => {
    const ours = structuredClone(base);
    ours.courses.splice(2, 1);
    const theirs = editCourse(base, 0, (course) => {
      course.code = "CIT1000";
    });

    const result = mergeCurriculums({ base, ours, theirs });

    if (!result.ok) throw new Error(JSON.stringify(result));
    expect(diffCurriculums(base, result.curriculum).courses.removed).toEqual([
      nth(base.courses, 2),
    ]);
  });

  test("reports a conflict when one side removes a course the other changes", () => {
    const ours = structuredClone(base);
    ours.courses.splice(0, 1);
    const theirs = editCourse(base, 0, (course) => {
      course.credits = 8;
    });

    expect(mergeCurriculums({ base, ours, theirs })).toMatchObject({
      ok: false,
      reason: "conflicts",
      conflicts: [
        { kind: "course", id: nth(base.courses, 0).id, field: "credits" },
      ],
    });
  });

  test("reports a conflict when both sides change a field of the curriculum", () => {
    const ours = { ...base, versionName: "v2" };
    const theirs = { ...base, versionName: "v3" };

    expect(mergeCurriculums({ base, ours, theirs })).toMatchObject({
      ok: false,
      reason: "conflicts",
      conflicts: [{ kind: "curriculum", field: "versionName" }],
    });
  });
  test("rejects a merge whose result is not a valid curriculum", () => {
    const removed = nth(base.courses, 0);
    const ours = structuredClone(base);
    ours.courses = ours.courses.filter((course) => course.id !== removed.id);
    const theirs = editCourse(base, 1, (course) => {
      course.prerequisiteIds = [...course.prerequisiteIds, removed.id];
    });

    const result = mergeCurriculums({ base, ours, theirs });

    expect(result.ok).toBe(false);
    if (result.ok || result.reason !== "invalid")
      throw new Error("The merge should be invalid");
    expect(result.message.length).toBeGreaterThan(0);
  });
});

describe("diffCurriculums key order", () => {
  test("ignores the order of the keys of a slot", () => {
    const curriculum = loadSampleCurriculum("udp/derecho_2023.malla");
    const reordered = editCourse(curriculum, 0, (course) => {
      course.slots = course.slots.map(({ programYear, term, position }) => ({
        position,
        term,
        programYear,
      }));
    });

    expect(diffCurriculums(curriculum, reordered).courses.changed).toEqual([]);
  });
});
