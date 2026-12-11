"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { OptionalLabel } from "@/components/builder/details-form";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import type { ContributionResult } from "@/types/contributions";
import { FILE_TOO_LARGE, MAX_FILE_LENGTH } from "@/utils/contribution-requests";

const LICENSE_URL = "https://creativecommons.org/licenses/by-sa/4.0/deed.es";

export type ContributionMessage = {
  title: string;
  description: string;
  acceptLicense: boolean;
};

export const EMPTY_MESSAGE: ContributionMessage = {
  title: "",
  description: "",
  acceptLicense: false,
};

export function ProposalFields({
  message,
  onChange,
  keepsTitle = false,
}: {
  message: ContributionMessage;
  onChange: (message: ContributionMessage) => void;
  keepsTitle?: boolean;
}) {
  return (
    <>
      <Field className="gap-2">
        {keepsTitle ? (
          <OptionalLabel htmlFor="contribution-title">Título</OptionalLabel>
        ) : (
          <FieldLabel htmlFor="contribution-title">Título</FieldLabel>
        )}
        <Input
          id="contribution-title"
          placeholder={
            keepsTitle
              ? "Déjalo vacío para mantener el título actual"
              : "Ej. Corrige los créditos de Cálculo I"
          }
          maxLength={120}
          required={!keepsTitle}
          value={message.title}
          onChange={(event) =>
            onChange({ ...message, title: event.target.value })
          }
        />
      </Field>
      <Field className="gap-2">
        <OptionalLabel htmlFor="contribution-description">
          Descripción
        </OptionalLabel>
        <Textarea
          id="contribution-description"
          placeholder="Qué cambiaste y dónde lo comprobaste, como el plan de estudios oficial."
          maxLength={5000}
          value={message.description}
          onChange={(event) =>
            onChange({ ...message, description: event.target.value })
          }
        />
      </Field>
    </>
  );
}

export function LicenseField({
  message,
  onChange,
}: {
  message: ContributionMessage;
  onChange: (message: ContributionMessage) => void;
}) {
  return (
    <Field orientation="horizontal" className="items-start gap-2.5">
      <Checkbox
        id="contribution-license"
        checked={message.acceptLicense}
        onCheckedChange={(checked) =>
          onChange({ ...message, acceptLicense: checked })
        }
      />
      <FieldLabel
        htmlFor="contribution-license"
        className="text-muted-foreground leading-snug font-normal"
      >
        <span>
          Acepto que lo que publico y propongo en Mi Malla se comparta bajo la
          licencia{" "}
          <a
            href={LICENSE_URL}
            target="_blank"
            rel="noreferrer"
            className="text-foreground underline underline-offset-4"
          >
            CC BY-SA 4.0
          </a>
          .
        </span>
      </FieldLabel>
    </Field>
  );
}

const SUCCESS_TITLES = {
  published: "Publicaste la malla",
  revised: "Publicaste tus cambios",
  proposed: "Enviaste tu propuesta",
  updated: "Actualizaste tu propuesta",
};

export function useSubmitContribution() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function submit<Request extends { file: string }>(
    request: Request,
    send: (request: Request) => Promise<ContributionResult>,
  ) {
    if (request.file.length > MAX_FILE_LENGTH) {
      setError(FILE_TOO_LARGE);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await send(request);
      if (!result.ok) {
        setError(result.reason);
        return;
      }
      toast.add({ type: "success", title: SUCCESS_TITLES[result.outcome] });
      router.push(
        "proposalId" in result
          ? `/proposals/${result.proposalId}`
          : `/${result.path}`,
      );
    });
  }

  return { submit, isPending, error };
}
