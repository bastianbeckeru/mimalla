"use client";

import { useEffect, useState } from "react";
import { findContributionTarget } from "@/app/builder/actions";
import { toast } from "@/components/ui/toast";
import type { ContributionTarget } from "@/types/contributions";

export function useContributionTarget(
  curriculumId: string | null,
): ContributionTarget | null | undefined {
  const [loaded, setLoaded] = useState<{
    curriculumId: string;
    target: ContributionTarget | null;
  } | null>(null);

  useEffect(() => {
    if (curriculumId === null) return;
    let isCurrent = true;
    findContributionTarget(curriculumId)
      .then((target) => {
        if (isCurrent) setLoaded({ curriculumId, target });
      })
      .catch(() =>
        toast.add({
          type: "error",
          title: "No pudimos cargar la malla publicada",
          description: "Revisa tu conexión e inténtalo de nuevo.",
        }),
      );
    return () => {
      isCurrent = false;
    };
  }, [curriculumId]);

  return curriculumId !== null && loaded?.curriculumId === curriculumId
    ? loaded.target
    : undefined;
}
