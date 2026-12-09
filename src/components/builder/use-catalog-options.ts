"use client";

import { useEffect, useState } from "react";
import { toast } from "@/components/ui/toast";

export function useCatalogOptions<T>(url: string | null): T[] | null {
  const [loaded, setLoaded] = useState<{ url: string; options: T[] } | null>(
    null,
  );

  useEffect(() => {
    if (url === null) return;
    let isCurrent = true;
    fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`${url} answered ${response.status}`);
        return response.json() as Promise<T[]>;
      })
      .then((options) => {
        if (isCurrent) setLoaded({ url, options });
      })
      .catch(() =>
        toast.add({
          type: "error",
          title: "No pudimos cargar el catálogo",
          description: "Revisa tu conexión e inténtalo de nuevo.",
        }),
      );
    return () => {
      isCurrent = false;
    };
  }, [url]);

  return url !== null && loaded?.url === url ? loaded.options : null;
}
