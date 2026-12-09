"use client";

import { useState } from "react";
import { publishFromBuilder } from "@/app/builder/actions";
import CatalogCombobox, {
  type CatalogChoice,
} from "@/components/builder/catalog-combobox";
import {
  type ContributionMessage,
  EMPTY_MESSAGE,
  LicenseField,
  ProposalFields,
  useSubmitContribution,
} from "@/components/builder/contribution-fields";
import ContributionReview from "@/components/builder/contribution-review";
import { OptionalLabel } from "@/components/builder/details-form";
import { useCatalogOptions } from "@/components/builder/use-catalog-options";
import { useContributionTarget } from "@/components/builder/use-contribution-target";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { exportFile } from "@/curriculum/export";
import type { Draft } from "@/types/builder";
import type {
  InstitutionOption,
  ProgramOption,
  PublishRequest,
} from "@/types/contributions";
import { findSameInstitution, findSameProgram } from "@/utils/catalog-search";
import { COUNTRY_CODES, getCountryName } from "@/utils/countries";

const COUNTRIES = COUNTRY_CODES.map((code) => ({
  code,
  name: getCountryName(code),
})).toSorted((a, b) => a.name.localeCompare(b.name, "es"));

function NewInstitutionFields({
  acronym,
  country,
  onAcronymChange,
  onCountryChange,
}: {
  acronym: string;
  country: string;
  onAcronymChange: (acronym: string) => void;
  onCountryChange: (country: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field className="gap-2">
        <OptionalLabel htmlFor="publish-acronym">Sigla</OptionalLabel>
        <Input
          id="publish-acronym"
          placeholder="Ej. UdeA"
          maxLength={30}
          value={acronym}
          onChange={(event) => onAcronymChange(event.target.value)}
        />
      </Field>
      <Field className="gap-2">
        <FieldLabel htmlFor="publish-country">País</FieldLabel>
        <NativeSelect
          id="publish-country"
          className="w-full"
          required
          value={country}
          onChange={(event) => onCountryChange(event.target.value)}
        >
          <NativeSelectOption value="" disabled>
            Elige un país
          </NativeSelectOption>
          {COUNTRIES.map(({ code, name }) => (
            <NativeSelectOption key={code} value={code}>
              {name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
    </div>
  );
}

export default function PublishForm({
  draft,
  needsLicense,
}: {
  draft: Draft;
  needsLicense: boolean;
}) {
  const { effectiveYear } = draft.curriculum;
  const [institutionQuery, setInstitutionQuery] = useState(
    draft.curriculum.institution,
  );
  const [institution, setInstitution] =
    useState<CatalogChoice<InstitutionOption>>(null);
  const [acronym, setAcronym] = useState("");
  const [country, setCountry] = useState("");
  const [programQuery, setProgramQuery] = useState(
    draft.curriculum.programName,
  );
  const [program, setProgram] = useState<CatalogChoice<ProgramOption>>(null);
  const [department, setDepartment] = useState("");
  const [message, setMessage] = useState<ContributionMessage>(EMPTY_MESSAGE);
  const { submit, isPending, error } = useSubmitContribution();

  const institutions =
    useCatalogOptions<InstitutionOption>("/api/institutions");
  const programs = useCatalogOptions<ProgramOption>(
    institution !== null && institution !== "new"
      ? `/api/institutions/${institution.id}/programs`
      : null,
  );
  const chosenProgram = program !== null && program !== "new" ? program : null;
  const existing = chosenProgram?.curriculums.find(
    (curriculum) => curriculum.effectiveYear === effectiveYear,
  );
  const target = useContributionTarget(existing?.id ?? null);
  const isProposal = existing !== undefined && target?.isMaintainer !== true;
  const sameInstitution =
    institution === "new" && country !== ""
      ? findSameInstitution(institutions ?? [], {
          name: institutionQuery,
          acronym,
          country,
        })
      : undefined;
  const sameProgram =
    program === "new"
      ? findSameProgram(programs ?? [], { name: programQuery, department })
      : undefined;
  const isComplete =
    institution !== null &&
    program !== null &&
    (institution !== "new" || country !== "") &&
    sameInstitution === undefined &&
    sameProgram === undefined &&
    (existing === undefined || Boolean(target)) &&
    (!isProposal || message.title.trim() !== "") &&
    (!needsLicense || message.acceptLicense);

  function chooseInstitution(choice: CatalogChoice<InstitutionOption>) {
    setInstitution(choice);
    setProgram(null);
  }

  function toRequest(): PublishRequest | null {
    if (institution === null || program === null) return null;
    return {
      ...message,
      file: exportFile(draft),
      institution:
        institution === "new"
          ? { name: institutionQuery, acronym, country }
          : { id: institution.id },
      program:
        program === "new"
          ? { name: programQuery, department }
          : { id: program.id },
    };
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const request = toRequest();
        if (request) submit(request, publishFromBuilder);
      }}
    >
      <FieldGroup className="gap-4">
        <CatalogCombobox
          id="publish-institution"
          label="Institución"
          placeholder="Ej. Universidad de Chile"
          options={institutions}
          query={institutionQuery}
          onQueryChange={setInstitutionQuery}
          choice={institution}
          onChoiceChange={chooseInstitution}
          describe={(option) =>
            [option.acronym, getCountryName(option.country)]
              .filter(Boolean)
              .join(" · ")
          }
          newLabel="Nueva institución"
        />
        {institution === "new" && (
          <NewInstitutionFields
            acronym={acronym}
            country={country}
            onAcronymChange={setAcronym}
            onCountryChange={setCountry}
          />
        )}
        {sameInstitution && (
          <FieldError>
            «{sameInstitution.name}» ya está en el catálogo en ese país. Elígela
            de la lista.
          </FieldError>
        )}
        {institution !== null && (
          <CatalogCombobox
            id="publish-program"
            label="Programa"
            placeholder="Ej. Derecho"
            options={institution === "new" ? [] : programs}
            query={programQuery}
            onQueryChange={setProgramQuery}
            choice={program}
            onChoiceChange={setProgram}
            describe={(option) => option.department}
            newLabel="Nuevo programa"
          />
        )}
        {program === "new" && (
          <Field className="gap-2">
            <OptionalLabel htmlFor="publish-department">
              Facultad o departamento
            </OptionalLabel>
            <Input
              id="publish-department"
              placeholder="Ej. Facultad de Derecho"
              maxLength={200}
              value={department}
              onChange={(event) => setDepartment(event.target.value)}
            />
          </Field>
        )}
        {sameProgram && (
          <FieldError>
            «{sameProgram.name}» ya está en el catálogo
            {sameProgram.department ? ` en ${sameProgram.department}` : ""}.
            Elígelo de la lista o escribe otra facultad o departamento.
          </FieldError>
        )}
        <FieldDescription>
          Vigente desde {effectiveYear}. Si no es el año correcto, cámbialo en
          los detalles de la malla.
        </FieldDescription>
        {chosenProgram && existing && (
          <>
            <p className="text-sm">
              Ya hay una malla de {chosenProgram.name} vigente desde{" "}
              {effectiveYear}.
            </p>
            <ContributionReview draft={draft} target={target} />
          </>
        )}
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
              : existing
                ? "Publicar cambios"
                : "Publicar"}
        </Button>
      </DialogFooter>
    </form>
  );
}
