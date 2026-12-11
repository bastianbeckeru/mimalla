"use client";

import { UserPlus } from "lucide-react";
import { useState } from "react";
import { add } from "@/app/(marketing)/curriculums/[curriculumId]/maintainers/actions";
import Avatar from "@/components/account/avatar";
import { useProposalAction } from "@/components/proposals/use-proposal-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Person = { id: string; username: string; image: string | null };

export default function AddMaintainerForm({
  curriculumId,
  invitable,
}: {
  curriculumId: string;
  invitable: Person[];
}) {
  const [username, setUsername] = useState("");
  const { run, isPending } = useProposalAction();

  return (
    <div className="flex flex-col gap-3">
      {invitable.length > 0 && (
        <ul className="flex flex-col gap-2">
          {invitable.map((person) => (
            <li key={person.id} className="flex items-center gap-2 text-sm">
              <Avatar
                image={person.image}
                username={person.username}
                className="size-6 text-xs"
              />
              <span className="min-w-0 flex-1 truncate">
                @{person.username}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => run(() => add(curriculumId, person.username))}
              >
                <UserPlus data-icon="inline-start" />
                Agregar
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex max-w-sm gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          run(
            () => add(curriculumId, username),
            () => setUsername(""),
          );
        }}
      >
        <Input
          aria-label="Nombre de usuario"
          placeholder="@usuario"
          autoComplete="off"
          maxLength={31}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
        <Button type="submit" disabled={username.trim() === "" || isPending}>
          {isPending ? "Agregando…" : "Agregar"}
        </Button>
      </form>
    </div>
  );
}
