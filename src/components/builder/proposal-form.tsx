"use client";

import { useState } from "react";
import { proposeFromBuilder, updateFromBuilder } from "@/app/builder/actions";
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
  const { proposalId } = source;
  const isUpdate = proposalId !== undefined;
  const isProposal = isUpdate || target?.isMaintainer === false;
  const isComplete =
    Boolean(target) &&
    (!isProposal || isUpdate || message.title.trim() !== "") &&
    (!needsLicense || message.acceptLicense);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const contribution = {
          ...message,
          file: exportFile(draft),
          baseRevisionId: source.revisionId,
        };
        if (isUpdate)
          submit({ ...contribution, proposalId }, updateFromBuilder);
        else
          submit(
            { ...contribution, curriculumId: source.curriculumId },
            proposeFromBuilder,
          );
      }}
    >
      <FieldGroup className="gap-4">
        <ContributionReview draft={draft} target={target} isUpdate={isUpdate} />
        {isProposal && (
          <ProposalFields
            message={message}
            onChange={setMessage}
            keepsTitle={isUpdate}
          />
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
            : isUpdate
              ? "Actualizar propuesta"
              : isProposal
                ? "Enviar propuesta"
                : "Publicar cambios"}
        </Button>
      </DialogFooter>
    </form>
  );
}
