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
  const isComplete =
    message.title.trim() !== "" && (!needsLicense || message.acceptLicense);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        submit(() =>
          proposeFromBuilder({
            ...message,
            file: exportFile(draft),
            curriculumId: source.curriculumId,
            baseRevisionId: source.revisionId,
          }),
        );
      }}
    >
      <FieldGroup className="gap-4">
        <ProposalFields message={message} onChange={setMessage} />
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
          {isPending ? "Enviando…" : "Enviar propuesta"}
        </Button>
      </DialogFooter>
    </form>
  );
}
