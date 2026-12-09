import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import SignInPrompt from "@/components/account/sign-in-prompt";
import RevisionDiff from "@/components/curriculum/revision-diff";
import ProposalStatus from "@/components/proposals/proposal-status";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { getOwnProposal } from "@/server/db/queries/proposals";

export const metadata: Metadata = { title: "Propuesta de cambios · Mi Malla" };

const dateFormat = new Intl.DateTimeFormat("es", { dateStyle: "long" });

export default async function ProposalPage({
  params,
}: {
  params: Promise<{ proposalId: string }>;
}) {
  const { proposalId } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session)
    return (
      <main className="mx-auto flex w-full max-w-lg flex-col gap-6 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold">Propuesta de cambios</h1>
        <SignInPrompt />
      </main>
    );
  const proposal = await getOwnProposal(db, {
    proposalId,
    authorId: session.user.id,
  });
  if (!proposal) notFound();

  return (
    <main className="mx-auto flex w-full max-w-310 min-w-0 flex-col gap-4 px-4 sm:px-6">
      <header className="flex flex-col gap-2">
        <Link
          href={`/${proposal.path}`}
          className="text-muted-foreground hover:text-foreground text-sm"
        >
          {proposal.institutionName} · {proposal.programName}{" "}
          {proposal.effectiveYear}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {proposal.title}
          </h1>
          <ProposalStatus status={proposal.status} />
        </div>
        <p className="text-muted-foreground text-xs">
          Enviada el {dateFormat.format(proposal.createdAt)}
        </p>
        {proposal.description && (
          <p className="max-w-prose text-sm whitespace-pre-line">
            {proposal.description}
          </p>
        )}
      </header>
      <div className="flex h-[70dvh] min-h-0 overflow-hidden rounded-md border">
        <RevisionDiff base={proposal.base} revision={proposal.proposed} />
      </div>
    </main>
  );
}
