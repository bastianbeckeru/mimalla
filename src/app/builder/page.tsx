import type { Metadata } from "next";
import { headers } from "next/headers";
import Builder from "@/components/builder/builder";
import { auth } from "@/server/auth";
import { getCurrentRevision } from "@/server/catalog";
import { db } from "@/server/db/client";
import { isEntityId } from "@/server/db/columns";
import { findProposalStart } from "@/server/db/queries/proposals";

export const metadata: Metadata = {
  title: "Constructor | Mi Malla",
};

async function findProposalUpdate(proposalId: string) {
  if (!isEntityId("proposal", proposalId)) return null;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  return findProposalStart(db, { proposalId, authorId: session.user.id });
}

export default async function BuilderPage({
  searchParams,
}: {
  searchParams: Promise<{
    curriculum?: string | string[];
    proposal?: string | string[];
  }>;
}) {
  const { curriculum, proposal } = await searchParams;
  const revision =
    typeof proposal === "string"
      ? await findProposalUpdate(proposal)
      : typeof curriculum === "string"
        ? await getCurrentRevision(curriculum)
        : undefined;
  return <Builder revision={revision} />;
}
