"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "@/components/ui/toast";
import { importFile } from "@/curriculum/import";
import { useBuilderStore } from "@/stores/builder";
import type { CatalogRevision } from "@/types/builder";

export function useOpenRevision(
  revision: CatalogRevision | null | undefined,
  hasHydrated: boolean,
  onOpened: () => void,
) {
  const router = useRouter();
  const open = useBuilderStore((state) => state.open);
  const isHandled = useRef(false);

  useEffect(() => {
    if (!hasHydrated || revision === undefined || isHandled.current) return;
    isHandled.current = true;
    router.replace("/builder");
    const imported = revision ? importFile(revision.file) : null;
    if (!revision || !imported?.ok) {
      toast.add({
        type: "error",
        title: "No encontramos esa malla en el catálogo",
      });
      return;
    }
    const { file: _file, ...source } = revision;
    open(source, imported.draft);
    onOpened();
  }, [hasHydrated, revision, open, onOpened, router]);
}
