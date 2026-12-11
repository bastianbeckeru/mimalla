import type { Metadata } from "next";
import Builder from "@/components/builder/builder";
import { getCurrentRevision } from "@/server/catalog";

export const metadata: Metadata = {
  title: "Constructor | Mi Malla",
};

export default async function BuilderPage({
  searchParams,
}: {
  searchParams: Promise<{ curriculum?: string | string[] }>;
}) {
  const { curriculum } = await searchParams;
  const revision =
    typeof curriculum === "string"
      ? await getCurrentRevision(curriculum)
      : undefined;
  return <Builder revision={revision} />;
}
