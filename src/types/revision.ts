import type { Area, Course, Curriculum, Track } from "@/types/curriculum";

export type ItemTypes = { course: Course; area: Area; track: Track };
export type ItemKind = keyof ItemTypes;
export type Item = ItemTypes[ItemKind];
export type FieldOf<T> = Exclude<keyof T, "id">;

export type ItemChange<T extends Item> = {
  before: T;
  after: T;
  fields: FieldOf<T>[];
};

export type ItemDiff<T extends Item> = {
  added: T[];
  removed: T[];
  changed: ItemChange<T>[];
};

export type CurriculumDiff = {
  courses: ItemDiff<Course>;
  areas: ItemDiff<Area>;
  tracks: ItemDiff<Track>;
};

export type ChangeKind = "added" | "removed" | "changed";

export type DetailField = Exclude<
  keyof Curriculum,
  "areas" | "tracks" | "courses"
>;

export type Conflict =
  | { kind: "curriculum"; field: DetailField }
  | {
      [K in ItemKind]: {
        kind: K;
        id: ItemTypes[K]["id"];
        field: FieldOf<ItemTypes[K]>;
      };
    }[ItemKind];
