"use client";

import { useState } from "react";
import { proposeFromBuilder } from "@/app/builder/actions";
import {
  type ContributionMessage,
  EMPTY_MESSAGE,
  LicenseField,
  ProposalFields,
  useSubmitContribution,
} from "@/components/builder/contribution-fields";
import ContributionReview from "@/components/builder/contribution-review";
import { useContributionTarget } from "@/components/builder/use-contribution-target";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { exportFile } from "@/curriculum/export";
import type { CurriculumSource, Draft } from "@/types/builder";

export default function ProposalForm({
  draft,
  source,
  needsLicense,
}: {
  draft: Draft;
  source: CurriculumSource;
  needsLicense: boolean;
}) {
  const [message, setMessage] = useState<ContributionMessage>(EMPTY_MESSAGE);
  const { submit, isPending, error } = useSubmitContribution();
  const target = useContributionTarget(source.curriculumId);
  const isProposal = target?.isMaintainer === false;
  const isComplete =
    Boolean(target) &&
    (!isProposal || message.title.trim() !== "") &&
    (!needsLicense || message.acceptLicense);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        submit(
          {
            ...message,
            file: exportFile(draft),
            curriculumId: source.curriculumId,
            baseRevisionId: source.revisionId,
          },
          proposeFromBuilder,
        );
      }}
    >
      <FieldGroup className="gap-4">
        <ContributionReview draft={draft} target={target} />
        {isProposal && (
          <ProposalFields message={message} onChange={setMessage} />
        )}
        {needsLicense && (
          <LicenseField message={message} onChange={setMessage} />
        )}
        {error && <FieldError>{error}</FieldError>}
      </FieldGroup>
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>
          Cancelar
        </DialogClose>
        <Button type="submit" disabled={!isComplete || isPending}>
          {isPending
            ? "Enviando…"
            : isProposal
              ? "Enviar propuesta"
              : "Publicar cambios"}
        </Button>
      </DialogFooter>
    </form>
  );
}
