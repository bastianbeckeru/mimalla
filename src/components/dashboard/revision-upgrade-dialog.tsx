"use client";

import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import {
  COURSE_FIELD_LABELS,
  formatCourseField,
} from "@/components/curriculum/revision-changes";
import { STATUS_LABELS } from "@/components/trajectory/enrollment-card";
import {
  AdaptiveDialog,
  AdaptiveDialogBody,
  AdaptiveDialogContent,
  AdaptiveDialogDescription,
  AdaptiveDialogFooter,
  AdaptiveDialogHeader,
  AdaptiveDialogTitle,
} from "@/components/ui/adaptive-dialog";
import { Button } from "@/components/ui/button";
import type { Curriculum, TermSystem } from "@/types/curriculum";
import type { Enrollment, GradingScale } from "@/types/trajectory";
import { getCourseGrade } from "@/utils/grades";
import { TERM_LABELS } from "@/utils/period-key";
import type { NewerRevision } from "@/utils/trajectory/base-curriculum";

const TERM_SYSTEM_LABELS: Record<TermSystem, string> = {
  semester: "Semestral",
  trimester: "Trimestral",
  annual: "Anual",
};

function pluralize(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

function describeEnrollment(enrollment: Enrollment, scale: GradingScale) {
  const grade = getCourseGrade(enrollment, scale);
  const period = `${TERM_LABELS[enrollment.term]?.toLowerCase()} ${enrollment.year}`;
  return [
    STATUS_LABELS[enrollment.status],
    period,
    grade === null ? null : `nota ${grade.toFixed(1)}`,
  ]
    .filter(Boolean)
    .join(", ");
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {description && (
          <p className="text-muted-foreground text-xs">{description}</p>
        )}
      </div>
      <ul className="divide-y rounded-lg border text-sm">{children}</ul>
    </section>
  );
}

export default function RevisionUpgradeDialog({
  base,
  newer,
  gradingScale,
  onAccept,
  onDecline,
}: {
  base: Curriculum;
  newer: NewerRevision;
  gradingScale: GradingScale;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const {
    addedCourses,
    removedCourses,
    changedCourses,
    minorChangeCount,
    termSystem,
  } = newer.upgrade;
  const losesProgress = removedCourses.some(({ enrollments }) =>
    enrollments.some(
      (enrollment) =>
        enrollment.status !== "PENDING" ||
        getCourseGrade(enrollment, gradingScale) !== null,
    ),
  );

  return (
    <AdaptiveDialog
      open
      onOpenChange={(open) => {
        if (!open) onDecline();
      }}
    >
      <AdaptiveDialogContent className="sm:max-w-lg">
        <AdaptiveDialogHeader>
          <AdaptiveDialogTitle>Tu malla curricular cambió</AdaptiveDialogTitle>
          <AdaptiveDialogDescription>
            Hay una nueva revisión de la malla curricular de{" "}
            {newer.curriculum.programName}. Revisa cómo cambia tu malla antes de
            actualizarla. Tus cursos mantienen su periodo, estado y notas.
          </AdaptiveDialogDescription>
        </AdaptiveDialogHeader>
        <AdaptiveDialogBody className="max-h-[60vh] space-y-4 overflow-y-auto">
          {addedCourses.length > 0 && (
            <Section
              title="Cursos nuevos"
              description="Aparecerán pendientes en el período que les corresponde."
            >
              {addedCourses.map((course) => (
                <li key={course.id} className="px-3 py-2">
                  {course.name}
                </li>
              ))}
            </Section>
          )}
          {removedCourses.length > 0 && (
            <Section
              title="Cursos eliminados"
              description="Se quitarán de tu malla."
            >
              {removedCourses.map(({ course, enrollments }) => (
                <li key={course.id} className="space-y-0.5 px-3 py-2">
                  <p>{course.name}</p>
                  <p className="text-muted-foreground text-xs">
                    {enrollments.length === 0
                      ? "No está en tu malla."
                      : enrollments
                          .map((enrollment) =>
                            describeEnrollment(enrollment, gradingScale),
                          )
                          .join(" · ")}
                  </p>
                </li>
              ))}
            </Section>
          )}
          {(changedCourses.length > 0 || termSystem) && (
            <Section title="Cambios">
              {termSystem && (
                <li className="px-3 py-2">
                  Régimen: {TERM_SYSTEM_LABELS[termSystem.before]} →{" "}
                  {TERM_SYSTEM_LABELS[termSystem.after]}
                </li>
              )}
              {changedCourses.map(({ before, after, fields }) => (
                <li key={after.id} className="space-y-0.5 px-3 py-2">
                  <p>{after.name}</p>
                  {fields.map((field) => (
                    <p key={field} className="text-muted-foreground text-xs">
                      {COURSE_FIELD_LABELS[field]}:{" "}
                      {formatCourseField(field, before, base)} →{" "}
                      {formatCourseField(field, after, newer.curriculum)}
                    </p>
                  ))}
                </li>
              ))}
            </Section>
          )}
          {minorChangeCount > 0 && (
            <p className="text-muted-foreground text-sm">
              También se aplicarán{" "}
              {pluralize(minorChangeCount, "cambio menor", "cambios menores")},
              como nombres y códigos.
            </p>
          )}
          {losesProgress && (
            <p className="border-destructive/30 bg-destructive/5 flex gap-2 rounded-lg border px-3 py-2 text-sm">
              <TriangleAlert className="text-destructive mt-0.5 size-4 shrink-0" />
              Perderás el estado y las notas de los cursos eliminados. Si
              quieres guardarlos, descarga tu progreso desde Ajustes antes de
              actualizar.
            </p>
          )}
        </AdaptiveDialogBody>
        <AdaptiveDialogFooter>
          <Button variant="outline" onClick={onDecline}>
            Ahora no
          </Button>
          <Button onClick={onAccept}>Actualizar mi malla</Button>
        </AdaptiveDialogFooter>
      </AdaptiveDialogContent>
    </AdaptiveDialog>
  );
}
