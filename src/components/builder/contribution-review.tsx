"use client";

import { Loader2 } from "lucide-react";
import RevisionChanges from "@/components/curriculum/revision-changes";
import { FieldError } from "@/components/ui/field";
import { importFile } from "@/curriculum/import";
import { diffCurriculums } from "@/curriculum/revisions";
import type { Draft } from "@/types/builder";
import type { ContributionTarget } from "@/types/contributions";
import type { Curriculum } from "@/types/curriculum";

function keepsCatalogValues(uploaded: Curriculum, published: Curriculum) {
  return (
    uploaded.programName !== published.programName ||
    uploaded.institution !== published.institution ||
    uploaded.effectiveYear !== published.effectiveYear
  );
}

function describeOutcome(target: ContributionTarget, isUpdate: boolean) {
  if (isUpdate)
    return "Tu propuesta se reemplaza por esta versión, y las aprobaciones y objeciones que tenía se borran.";
  return target.isMaintainer
    ? "Mantienes esta malla, así que tus cambios se publican de inmediato como una nueva revisión."
    : "Lo que envíes será una propuesta de cambios para quienes mantienen esta malla.";
}

export default function ContributionReview({
  draft,
  target,
  isUpdate = false,
}: {
  draft: Draft;
  target: ContributionTarget | null | undefined;
  isUpdate?: boolean;
}) {
  if (target === undefined)
    return <Loader2 className="text-muted-foreground size-5 animate-spin" />;
  const imported = target ? importFile(target.file) : null;
  if (!target || !imported?.ok)
    return (
      <FieldError>
        Esta malla ya no está en el catálogo o no recibe cambios.
      </FieldError>
    );

  const published = imported.draft.curriculum;
  const uploaded: Curriculum = {
    ...draft.curriculum,
    programName: published.programName,
    institution: published.institution,
    effectiveYear: published.effectiveYear,
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="bg-muted rounded-lg px-3 py-2.5 text-sm">
        {describeOutcome(target, isUpdate)}
      </p>
      {keepsCatalogValues(draft.curriculum, published) && (
        <p className="text-muted-foreground text-sm">
          Tu malla tiene otro programa, institución o año de vigencia. Se
          mantienen los del catálogo: {published.programName},{" "}
          {published.institution}, vigente desde {published.effectiveYear}.
        </p>
      )}
      <section
        aria-label="Tus cambios"
        className="max-h-72 overflow-y-auto rounded-lg border p-3"
      >
        <RevisionChanges
          base={published}
          revision={uploaded}
          diff={diffCurriculums(published, uploaded)}
          selectedCourseId={null}
        />
      </section>
    </div>
  );
}
