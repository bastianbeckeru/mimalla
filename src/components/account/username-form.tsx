"use client";

import { useActionState } from "react";
import { changeOwnUsername } from "@/app/(marketing)/account/actions";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export default function UsernameForm({ username }: { username: string }) {
  const [result, formAction, pending] = useActionState(changeOwnUsername, null);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <Field data-invalid={result?.ok === false || undefined}>
        <FieldLabel htmlFor="username">Nombre de usuario</FieldLabel>
        <Input
          id="username"
          name="username"
          defaultValue={result?.ok ? result.username : username}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={result?.ok === false || undefined}
          required
        />
        {result?.ok === false ? (
          <FieldError>{result.reason}</FieldError>
        ) : (
          <FieldDescription>
            {result?.ok
              ? "Guardado."
              : "Es público: aparece junto a lo que publicas y propones."}
          </FieldDescription>
        )}
      </Field>
      <Button type="submit" className="self-start" disabled={pending}>
        {pending ? "Guardando…" : "Guardar"}
      </Button>
    </form>
  );
}
