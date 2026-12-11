"use client";

import { useTransition } from "react";
import { toast } from "@/components/ui/toast";

type ActionResult = { ok: true } | { ok: false; reason: string };

export function useProposalAction() {
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<ActionResult>, onDone?: () => void) {
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        toast.add({
          type: "error",
          title: "No pudimos guardar tu respuesta",
          description: result.reason,
        });
        return;
      }
      onDone?.();
    });
  }

  return { run, isPending };
}
