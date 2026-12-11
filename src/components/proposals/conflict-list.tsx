import type { Area, Course, Curriculum, Track } from "@/types/curriculum";
import type { Conflict, DetailField, FieldOf } from "@/types/revision";

const FIELD_LABELS = {
  course: {
    name: "nombre",
    code: "código",
    credits: "créditos",
    areaId: "área",
    trackIds: "planes",
    duration: "duración",
    prerequisiteIds: "prerrequisitos",
    prerequisiteCredits: "créditos aprobados mínimos",
    isElective: "electivo",
    slots: "ubicación",
  } satisfies Record<FieldOf<Course>, string>,
  area: { name: "nombre", color: "color" } satisfies Record<
    FieldOf<Area>,
    string
  >,
  track: { name: "nombre", credentialType: "credencial" } satisfies Record<
    FieldOf<Track>,
    string
  >,
  curriculum: {
    programName: "programa",
    institution: "institución",
    effectiveYear: "año de vigencia",
    versionName: "versión",
    termSystem: "régimen",
    periods: "periodos",
  } satisfies Record<DetailField, string>,
};

const ITEM_LABELS = { course: "Curso", area: "Área", track: "Plan" };

function describe(conflict: Conflict, current: Curriculum) {
  if (conflict.kind === "curriculum")
    return `Datos de la malla: ${FIELD_LABELS.curriculum[conflict.field]}`;
  const items: { id: string; name: string }[] = {
    course: current.courses,
    area: current.areas,
    track: current.tracks,
  }[conflict.kind];
  const name = items.find(({ id }) => id === conflict.id)?.name ?? conflict.id;
  const labels: Record<string, string> = FIELD_LABELS[conflict.kind];
  return `${ITEM_LABELS[conflict.kind]} «${name}»: ${labels[conflict.field]}`;
}

export default function ConflictList({
  conflicts,
  current,
}: {
  conflicts: Conflict[];
  current: Curriculum;
}) {
  return (
    <ul className="list-disc pl-5 text-sm">
      {conflicts.map((conflict) => {
        const text = describe(conflict, current);
        return <li key={text}>{text}</li>;
      })}
    </ul>
  );
}
