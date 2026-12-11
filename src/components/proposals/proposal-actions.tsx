"use client";

import { Check, PencilLine, X } from "lucide-react";
import Link from "next/link";
import {
  approve,
  close,
} from "@/app/(marketing)/proposals/[proposalId]/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useCollaborationAction } from "@/hooks/use-collaboration-action";

export default function ProposalActions({
  proposalId,
  canApprove,
  canClose,
  canUpdate,
  isMergeable,
}: {
  proposalId: string;
  canApprove: boolean;
  canClose: boolean;
  canUpdate: boolean;
  isMergeable: boolean;
}) {
  const { run, isPending } = useCollaborationAction();

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canUpdate && (
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href={`/builder?proposal=${proposalId}`} />}
        >
          <PencilLine data-icon="inline-start" />
          Actualizar en el constructor
        </Button>
      )}
      {canClose && (
        <AlertDialog>
          <AlertDialogTrigger
            render={<Button variant="outline" disabled={isPending} />}
          >
            <X data-icon="inline-start" />
            Cerrar
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Cerrar esta propuesta?</AlertDialogTitle>
              <AlertDialogDescription>
                Sus cambios no llegarán a la malla. Una propuesta cerrada no se
                puede volver a abrir.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => run(() => close(proposalId))}
              >
                Cerrar propuesta
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      {canApprove && (
        <Button
          disabled={!isMergeable || isPending}
          onClick={() => run(() => approve(proposalId))}
        >
          <Check data-icon="inline-start" />
          {isPending ? "Guardando…" : "Aprobar y publicar"}
        </Button>
      )}
    </div>
  );
}
