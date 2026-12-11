"use client";

import { useTransition } from "react";
import { toast } from "@/components/ui/toast";
import type { ActionResult } from "@/types/contributions";

export function useCollaborationAction() {
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<ActionResult>, onDone?: () => void) {
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        toast.add({
          type: "error",
          title: "No pudimos guardar el cambio",
          description: result.reason,
        });
        return;
      }
      onDone?.();
    });
  }

  return { run, isPending };
}
