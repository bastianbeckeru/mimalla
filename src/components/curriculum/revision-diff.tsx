"use client";

import { cn } from "cn";
import { Minus, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import CourseCard from "@/components/curriculum/course-card";
import RevisionChanges from "@/components/curriculum/revision-changes";
import { getCourseColor } from "@/curriculum/colors";
import {
  getCourseCards,
  getCourseHeight,
  getDefaultCredits,
} from "@/curriculum/grid";
import {
  GRID_CELL_HEIGHT,
  GRID_CELL_WIDTH,
  GRID_GAP,
  HEADER_ROWS,
} from "@/curriculum/grid-cells";
import { findPeriodIndex, getPeriodLabel } from "@/curriculum/periods";
import { diffCurriculums } from "@/curriculum/revisions";
import type { Course, CourseId, Curriculum } from "@/types/curriculum";
import type { ChangeKind } from "@/types/revision";

const KIND_MARKS: Record<
  ChangeKind,
  { surface: string; badge: string; icon: typeof Plus; label: string }
> = {
  added: {
    surface: "ring-success ring-2",
    badge: "bg-success",
    icon: Plus,
    label: "nuevo",
  },
  removed: {
    surface: "ring-destructive ring-2",
    badge: "bg-destructive",
    icon: Minus,
    label: "eliminado",
  },
  changed: {
    surface: "ring-warning ring-2",
    badge: "bg-warning",
    icon: Pencil,
    label: "modificado",
  },
};

type DiffCard = {
  id: string;
  course: Course;
  column: number;
  row: number;
  height: number;
  duration: number;
};

function placeRemovedCards(
  revision: Curriculum,
  removed: Course[],
  firstRow: number,
): DiffCard[] {
  const columns = revision.periods.length;
  const defaultCredits = getDefaultCredits(revision);
  const nextFreeRow = Array.from({ length: columns }, () => firstRow);

  return removed.flatMap((course) =>
    course.slots.flatMap((slot, slotIndex) => {
      const columnIndex = findPeriodIndex(revision.periods, slot);
      if (columnIndex === -1) return [];
      const duration = Math.min(course.duration, columns - columnIndex);
      const spanned = nextFreeRow.slice(columnIndex, columnIndex + duration);
      const row = Math.max(...spanned);
      const height = getCourseHeight(course.credits, defaultCredits);
      nextFreeRow.fill(row + height, columnIndex, columnIndex + duration);
      return [
        {
          id: `${course.id}/${slotIndex}`,
          course,
          column: columnIndex + 1,
          row,
          height,
          duration,
        },
      ];
    }),
  );
}

function ChangeMark({ kind }: { kind: ChangeKind }) {
  const { badge, icon: Icon } = KIND_MARKS[kind];
  return (
    <span
      aria-hidden
      className={cn(
        "text-background absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full",
        badge,
      )}
    >
      <Icon className="size-2.5" strokeWidth={3} />
    </span>
  );
}

export default function RevisionDiff({
  base,
  revision,
}: {
  base: Curriculum;
  revision: Curriculum;
}) {
  const [selectedCourseId, setSelectedCourseId] = useState<CourseId | null>(
    null,
  );
  const diff = diffCurriculums(base, revision);
  const kinds = new Map<CourseId, ChangeKind>([
    ...diff.courses.added.map(({ id }) => [id, "added"] as const),
    ...diff.courses.changed.map(({ after }) => [after.id, "changed"] as const),
    ...diff.courses.removed.map(({ id }) => [id, "removed"] as const),
  ]);

  const cards: DiffCard[] = getCourseCards(revision);
  const revisionRows = Math.max(
    0,
    ...cards.map((card) => card.row + card.height - 1),
  );
  const removedCards = placeRemovedCards(
    revision,
    diff.courses.removed,
    revisionRows + 1,
  );
  const columns = revision.periods.length;
  const rows = Math.max(
    1,
    ...[...cards, ...removedCards].map((card) => card.row + card.height - 1),
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 lg:flex-row">
      <section
        aria-label="Cambios en la malla curricular"
        className="min-w-0 flex-1 overflow-auto p-4"
      >
        <div
          className="relative grid w-max"
          style={{
            gridTemplateColumns: `repeat(${columns}, ${GRID_CELL_WIDTH}rem)`,
            gridTemplateRows: `auto repeat(${rows}, ${GRID_CELL_HEIGHT}rem)`,
            gap: `${GRID_GAP}rem`,
          }}
        >
          {revision.periods.map((period, index) => (
            <h2
              key={`${period.programYear}-${period.term}`}
              className="text-muted-foreground truncate px-2 py-1 text-xs font-semibold"
              style={{ gridColumn: index + 1, gridRow: 1 }}
            >
              {getPeriodLabel(revision.termSystem, period)}
            </h2>
          ))}
          {[...cards, ...removedCards].map((card) => {
            const kind = kinds.get(card.course.id);
            const curriculum = kind === "removed" ? base : revision;
            return (
              <CourseCard
                key={card.id}
                course={card.course}
                curriculum={curriculum}
                gestureRole={null}
                isMuted={kind === undefined || kind === "removed"}
                surfaceClassName={kind && KIND_MARKS[kind].surface}
                decoration={kind && <ChangeMark kind={kind} />}
                label={
                  kind
                    ? `${card.course.name}, ${KIND_MARKS[kind].label}`
                    : undefined
                }
                color={getCourseColor(curriculum, card.course)}
                isSelected={card.course.id === selectedCourseId}
                onSelect={() =>
                  setSelectedCourseId(
                    card.course.id === selectedCourseId ? null : card.course.id,
                  )
                }
                className={kind ? "cursor-pointer" : "cursor-default"}
                style={{
                  gridColumn: `${card.column} / span ${card.duration}`,
                  gridRow: `${HEADER_ROWS + card.row} / span ${card.height}`,
                }}
              />
            );
          })}
        </div>
      </section>
      <aside
        aria-label="Detalle de los cambios"
        className="shrink-0 overflow-y-auto border-t p-4 lg:w-80 lg:border-t-0 lg:border-l"
      >
        <RevisionChanges
          base={base}
          revision={revision}
          diff={diff}
          selectedCourseId={selectedCourseId}
        />
      </aside>
    </div>
  );
}
