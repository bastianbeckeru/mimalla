"use client";

import { leave } from "@/app/(marketing)/curriculums/[curriculumId]/maintainers/actions";
import { useProposalAction } from "@/components/proposals/use-proposal-action";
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

export default function LeaveButton({
  curriculumId,
}: {
  curriculumId: string;
}) {
  const { run, isPending } = useProposalAction();

  return (
    <AlertDialog>
      <AlertDialogTrigger
        render={<Button variant="outline" size="sm" disabled={isPending} />}
      >
        Dejar de mantener
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Dejar de mantener esta malla?</AlertDialogTitle>
          <AlertDialogDescription>
            Ya no podrás aprobar sus propuestas ni cambiarla directamente. Otra
            persona que la mantenga podrá agregarte de nuevo.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => run(() => leave(curriculumId))}
          >
            Dejar de mantener
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
