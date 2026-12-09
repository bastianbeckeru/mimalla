"use client";

import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { findSuggestions, hasExactMatch } from "@/utils/catalog-search";

const MAX_SUGGESTIONS = 6;

type Option = { id: string; name: string; acronym?: string };

export type CatalogChoice<T> = T | "new" | null;

export default function CatalogCombobox<T extends Option>({
  id,
  label,
  placeholder,
  options,
  query,
  onQueryChange,
  choice,
  onChoiceChange,
  describe,
  newLabel,
}: {
  id: string;
  label: string;
  placeholder: string;
  options: T[] | null;
  query: string;
  onQueryChange: (query: string) => void;
  choice: CatalogChoice<T>;
  onChoiceChange: (choice: CatalogChoice<T>) => void;
  describe: (option: T) => string | null;
  newLabel: string;
}) {
  if (choice !== null) {
    const isNew = choice === "new";
    return (
      <Field className="gap-2">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <div className="flex items-center gap-3 rounded-lg border px-3 py-2">
          <div id={id} className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">
              {isNew ? query.trim() : choice.name}
            </p>
            <p className="text-muted-foreground truncate text-xs">
              {isNew ? newLabel : describe(choice)}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChoiceChange(null)}
          >
            Cambiar
          </Button>
        </div>
      </Field>
    );
  }

  const suggestions = findSuggestions(options ?? [], query).slice(
    0,
    MAX_SUGGESTIONS,
  );
  const canCreate =
    options !== null && query.trim() !== "" && !hasExactMatch(options, query);

  return (
    <Field className="gap-2">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        placeholder={placeholder}
        autoComplete="off"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
      />
      {options === null ? (
        <Loader2 className="text-muted-foreground size-4 animate-spin" />
      ) : (
        <ul
          aria-label={`Sugerencias de ${label.toLowerCase()}`}
          className="flex flex-col gap-0.5"
        >
          {suggestions.map((option) => (
            <li key={option.id}>
              <button
                type="button"
                className="hover:bg-muted focus-visible:bg-muted flex w-full flex-col items-start rounded-md px-2.5 py-1.5 text-left outline-none"
                onClick={() => onChoiceChange(option)}
              >
                <span className="text-sm">{option.name}</span>
                {describe(option) && (
                  <span className="text-muted-foreground text-xs">
                    {describe(option)}
                  </span>
                )}
              </button>
            </li>
          ))}
          {canCreate && (
            <li>
              <button
                type="button"
                className="hover:bg-muted focus-visible:bg-muted text-muted-foreground flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm outline-none"
                onClick={() => onChoiceChange("new")}
              >
                <Plus className="size-3.5" />
                Agregar «{query.trim()}»
              </button>
            </li>
          )}
        </ul>
      )}
    </Field>
  );
}
