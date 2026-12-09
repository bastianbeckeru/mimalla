"use client";

import { cn } from "cn";
import { useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { CREDENTIAL_LABELS } from "@/curriculum/credentials";
import { compareSlots, getPeriodTitle } from "@/curriculum/periods";
import type { CurriculumDiff, ItemDiff } from "@/curriculum/revisions";
import type {
  Area,
  Course,
  CourseId,
  Curriculum,
  Track,
} from "@/types/curriculum";

export type ChangeKind = "added" | "removed" | "changed";

const KIND_LABELS: Record<ChangeKind, string> = {
  added: "Nuevo",
  removed: "Eliminado",
  changed: "Modificado",
};

const KIND_BADGE_CLASSES: Record<ChangeKind, string> = {
  added: "bg-success/15 text-success",
  removed: "bg-destructive/10 text-destructive",
  changed: "bg-warning/15 text-warning",
};

const COURSE_FIELD_LABELS: Record<Exclude<keyof Course, "id">, string> = {
  name: "Nombre",
  code: "Código",
  credits: "Créditos",
  areaId: "Área",
  trackIds: "Planes",
  duration: "Duración",
  prerequisiteIds: "Prerrequisitos",
  prerequisiteCredits: "Créditos aprobados mínimos",
  isElective: "Electivo",
  slots: "Ubicación",
};

const AREA_FIELD_LABELS: Record<Exclude<keyof Area, "id">, string> = {
  name: "Nombre",
  color: "Color",
};

const TRACK_FIELD_LABELS: Record<Exclude<keyof Track, "id">, string> = {
  name: "Nombre",
  credentialType: "Credencial",
};

const NONE = "Ninguno";

function nameOf({ courses, areas, tracks }: Curriculum, id: string) {
  return [...courses, ...areas, ...tracks].find((item) => item.id === id)?.name;
}

function listNames(ids: string[], curriculum: Curriculum) {
  return ids.length === 0
    ? NONE
    : ids.map((id) => nameOf(curriculum, id) ?? id).join(", ");
}

function formatCourseField(
  field: Exclude<keyof Course, "id">,
  course: Course,
  curriculum: Curriculum,
) {
  switch (field) {
    case "code":
      return course.code === "" ? "Sin código" : course.code;
    case "areaId":
      return course.areaId === null
        ? "Sin área"
        : (nameOf(curriculum, course.areaId) ?? course.areaId);
    case "trackIds":
      return listNames(course.trackIds, curriculum);
    case "prerequisiteIds":
      return listNames(course.prerequisiteIds, curriculum);
    case "duration":
      return `${course.duration} ${course.duration === 1 ? "periodo" : "periodos"}`;
    case "isElective":
      return course.isElective ? "Sí" : "No";
    case "slots":
      return course.slots
        .toSorted(compareSlots)
        .map(
          (slot) =>
            `${getPeriodTitle(curriculum.termSystem, slot)}, fila ${slot.position}`,
        )
        .join("; ");
    default:
      return String(course[field]);
  }
}

function formatTrackField(field: Exclude<keyof Track, "id">, track: Track) {
  if (field === "name") return track.name;
  return track.credentialType === null
    ? "Sin credencial"
    : CREDENTIAL_LABELS[track.credentialType];
}

type FieldChange = { label: string; before: string; after: string };

type Entry = {
  id: string;
  name: string;
  kind: ChangeKind;
  fields: FieldChange[];
};

type Field<T> = Exclude<keyof T, "id">;

type Sides = { before: Curriculum; after: Curriculum };

function getEntries<T extends Course | Area | Track>(
  { added, removed, changed }: ItemDiff<T>,
  labels: Record<Field<T>, string>,
  format: (field: Field<T>, item: T, curriculum: Curriculum) => string,
  sides: Sides,
): Entry[] {
  const unchanged = (kind: ChangeKind) => (item: T) => ({
    id: item.id,
    name: item.name,
    kind,
    fields: [],
  });
  return [
    ...added.map(unchanged("added")),
    ...removed.map(unchanged("removed")),
    ...changed.map(({ before, after, fields }) => ({
      id: after.id,
      name: after.name,
      kind: "changed" as const,
      fields: fields.map((field) => ({
        label: labels[field],
        before: format(field, before, sides.before),
        after: format(field, after, sides.after),
      })),
    })),
  ];
}

function ChangeList({
  title,
  entries,
  selectedId,
}: {
  title: string;
  entries: Entry[];
  selectedId: string | null;
}) {
  const selectedRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (selectedId !== null)
      selectedRef.current?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  if (entries.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-muted-foreground text-xs font-semibold">{title}</h3>
      <ul className="flex flex-col gap-2">
        {entries.map((entry) => (
          <li
            key={entry.id}
            ref={entry.id === selectedId ? selectedRef : undefined}
            className={cn(
              "rounded-lg border p-3 text-sm",
              entry.id === selectedId && "ring-ring ring-2",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="font-medium">{entry.name}</span>
              <Badge className={KIND_BADGE_CLASSES[entry.kind]}>
                {KIND_LABELS[entry.kind]}
              </Badge>
            </div>
            {entry.fields.length > 0 && (
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                {entry.fields.map(({ label, before, after }) => (
                  <div key={label} className="contents">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd>
                      <del className="text-muted-foreground">{before}</del>
                      {" → "}
                      <ins className="no-underline">{after}</ins>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function RevisionChanges({
  base,
  revision,
  diff,
  selectedCourseId,
}: {
  base: Curriculum;
  revision: Curriculum;
  diff: CurriculumDiff;
  selectedCourseId: CourseId | null;
}) {
  const sides = { before: base, after: revision };
  const courses = getEntries(
    diff.courses,
    COURSE_FIELD_LABELS,
    formatCourseField,
    sides,
  );
  const areas = getEntries(
    diff.areas,
    AREA_FIELD_LABELS,
    (field, area) => area[field],
    sides,
  );
  const tracks = getEntries(
    diff.tracks,
    TRACK_FIELD_LABELS,
    formatTrackField,
    sides,
  );

  if (courses.length + areas.length + tracks.length === 0)
    return (
      <p className="text-muted-foreground text-sm">
        No hay cambios entre estas versiones.
      </p>
    );

  return (
    <div className="flex flex-col gap-4">
      <ChangeList
        title="Cursos"
        entries={courses}
        selectedId={selectedCourseId}
      />
      <ChangeList title="Áreas" entries={areas} selectedId={null} />
      <ChangeList title="Planes" entries={tracks} selectedId={null} />
    </div>
  );
}
