import { DEFAULT_BASE_COLOR } from "@/curriculum/colors";
import { exportFile } from "@/curriculum/export";
import { importFile } from "@/curriculum/import";
import type { Curriculum } from "@/types/curriculum";
import type {
  CurriculumDiff,
  FieldOf,
  Item,
  ItemChange,
  ItemDiff,
  ItemKind,
  ItemTypes,
} from "@/types/revision";

function toCanonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(toCanonicalJson).join(",")}]`;
  if (value !== null && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map(
        (key) =>
          `${JSON.stringify(key)}:${toCanonicalJson((value as Record<string, unknown>)[key])}`,
      )
      .join(",")}}`;
  return JSON.stringify(value);
}

function toOrderInsensitiveKey(value: unknown) {
  if (!Array.isArray(value)) return toCanonicalJson(value);
  return JSON.stringify(value.map(toCanonicalJson).sort());
}

function isSameValue(a: unknown, b: unknown) {
  return toOrderInsensitiveKey(a) === toOrderInsensitiveKey(b);
}

function changedFields<T extends Item>(before: T, after: T) {
  return (Object.keys(after) as (keyof T)[]).filter(
    (field): field is FieldOf<T> =>
      field !== "id" && !isSameValue(before[field], after[field]),
  );
}

function diffItems<T extends Item>(before: T[], after: T[]): ItemDiff<T> {
  const beforeById = new Map(before.map((item) => [item.id, item]));
  const afterIds = new Set(after.map((item) => item.id));
  const changed: ItemChange<T>[] = [];
  for (const item of after) {
    const previous = beforeById.get(item.id);
    if (!previous) continue;
    const fields = changedFields(previous, item);
    if (fields.length > 0)
      changed.push({ before: previous, after: item, fields });
  }
  return {
    added: after.filter((item) => !beforeById.has(item.id)),
    removed: before.filter((item) => !afterIds.has(item.id)),
    changed,
  };
}

export function diffCurriculums(
  before: Curriculum,
  after: Curriculum,
): CurriculumDiff {
  return {
    courses: diffItems(before.courses, after.courses),
    areas: diffItems(before.areas, after.areas),
    tracks: diffItems(before.tracks, after.tracks),
  };
}

type DetailField = Exclude<keyof Curriculum, "areas" | "tracks" | "courses">;

type Conflict =
  | { kind: "curriculum"; field: DetailField }
  | {
      [K in ItemKind]: {
        kind: K;
        id: ItemTypes[K]["id"];
        field: FieldOf<ItemTypes[K]>;
      };
    }[ItemKind];

type MergeResult =
  | { ok: true; curriculum: Curriculum }
  | { ok: false; reason: "conflicts"; conflicts: Conflict[] }
  | { ok: false; reason: "invalid"; message: string };

function findInvalidity(curriculum: Curriculum) {
  const result = importFile(
    exportFile({
      curriculum,
      baseColor: DEFAULT_BASE_COLOR,
      handColoredAreaIds: [],
    }),
  );
  return result.ok ? null : result.reason;
}

type Sides<T> = { base: T; ours: T; theirs: T };

function mergeFields<T extends object>(
  { base, ours, theirs }: Sides<T | undefined>,
  fields: (keyof T)[],
  onConflict: (field: keyof T) => void,
) {
  const merged = { ...(ours ?? theirs) } as T;
  for (const field of fields) {
    const [b, o, t] = [base?.[field], ours?.[field], theirs?.[field]];
    if (isSameValue(o, t) || isSameValue(b, t)) continue;
    if (isSameValue(b, o)) merged[field] = t as T[keyof T];
    else onConflict(field);
  }
  return merged;
}

function mergeItems<K extends ItemKind>(
  kind: K,
  { base, ours, theirs }: Sides<ItemTypes[K][]>,
  conflicts: Conflict[],
) {
  type T = ItemTypes[K];
  const byId = (items: T[]) => new Map(items.map((item) => [item.id, item]));
  const [baseById, oursById, theirsById] = [
    byId(base),
    byId(ours),
    byId(theirs),
  ];
  const ids = [...new Set([...oursById.keys(), ...theirsById.keys()])];

  return ids.flatMap((id): T[] => {
    const sides = {
      base: baseById.get(id),
      ours: oursById.get(id),
      theirs: theirsById.get(id),
    };
    const kept = sides.ours ?? sides.theirs;
    if (sides.base && (!sides.ours || !sides.theirs)) {
      if (kept)
        for (const field of changedFields(sides.base, kept))
          conflicts.push({ kind, id, field } as Conflict);
      return [];
    }
    const fields = Object.keys(kept ?? {}) as (keyof T)[];
    return [
      mergeFields(sides, fields, (field) =>
        conflicts.push({ kind, id, field } as Conflict),
      ),
    ];
  });
}

export function mergeCurriculums(sides: Sides<Curriculum>): MergeResult {
  const conflicts: Conflict[] = [];
  const pick = <F extends "areas" | "tracks" | "courses">(field: F) => ({
    base: sides.base[field],
    ours: sides.ours[field],
    theirs: sides.theirs[field],
  });
  const { areas, tracks, courses, ...details } = sides.ours;
  const mergedDetails = mergeFields(
    sides,
    Object.keys(details) as DetailField[],
    (field) =>
      conflicts.push({ kind: "curriculum", field: field as DetailField }),
  );
  const curriculum: Curriculum = {
    ...mergedDetails,
    areas: mergeItems("area", pick("areas"), conflicts),
    tracks: mergeItems("track", pick("tracks"), conflicts),
    courses: mergeItems("course", pick("courses"), conflicts),
  };
  if (conflicts.length > 0)
    return { ok: false, reason: "conflicts", conflicts };
  const invalidity = findInvalidity(curriculum);
  if (invalidity) return { ok: false, reason: "invalid", message: invalidity };
  return { ok: true, curriculum };
}
