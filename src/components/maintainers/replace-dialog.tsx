"use client";

import { useState } from "react";
import { replace } from "@/app/(marketing)/curriculums/[curriculumId]/maintainers/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useCollaborationAction } from "@/hooks/use-collaboration-action";

export default function ReplaceDialog({
  curriculumId,
  maintainer,
}: {
  curriculumId: string;
  maintainer: { id: string; username: string };
}) {
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState("");
  const { run, isPending } = useCollaborationAction();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        Reemplazar
      </DialogTrigger>
      <DialogContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => replace(curriculumId, maintainer.id, username),
              () => setOpen(false),
            );
          }}
        >
          <DialogHeader>
            <DialogTitle>Reemplazar a @{maintainer.username}</DialogTitle>
            <DialogDescription>
              Escribe el usuario de quien pidió el reemplazo. Debe tener al
              menos una propuesta aprobada en esta malla.
            </DialogDescription>
          </DialogHeader>
          <Input
            aria-label="Nombre de usuario"
            placeholder="@usuario"
            autoComplete="off"
            maxLength={31}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>
              Cancelar
            </DialogClose>
            <Button
              type="submit"
              disabled={username.trim() === "" || isPending}
            >
              {isPending ? "Reemplazando…" : "Reemplazar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
