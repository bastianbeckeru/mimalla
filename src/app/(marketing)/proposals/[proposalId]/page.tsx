import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import SignInPrompt from "@/components/account/sign-in-prompt";
import RevisionDiff from "@/components/curriculum/revision-diff";
import CommentForm from "@/components/proposals/comment-form";
import ProposalActions from "@/components/proposals/proposal-actions";
import ProposalComments from "@/components/proposals/proposal-comments";
import ProposalReviews from "@/components/proposals/proposal-reviews";
import ProposalState from "@/components/proposals/proposal-state";
import ProposalStatus from "@/components/proposals/proposal-status";
import { auth } from "@/server/auth";
import { settleOpenedProposal } from "@/server/community-approval";
import { db } from "@/server/db/client";
import { isEntityId } from "@/server/db/columns";
import { getProposal } from "@/server/db/queries/proposals";
import { isMaintainer } from "@/server/db/queries/submissions";
import { canApprove } from "@/server/proposal-rules";

export const metadata: Metadata = { title: "Propuesta de cambios · Mi Malla" };

const dateFormat = new Intl.DateTimeFormat("es", { dateStyle: "long" });

export default async function ProposalPage({
  params,
}: {
  params: Promise<{ proposalId: string }>;
}) {
  const { proposalId } = await params;
  if (!isEntityId("proposal", proposalId)) notFound();
  await settleOpenedProposal(proposalId);
  const [session, proposal] = await Promise.all([
    headers().then((requestHeaders) =>
      auth.api.getSession({ headers: requestHeaders }),
    ),
    getProposal(db, proposalId, new Date()),
  ]);
  if (!proposal) notFound();

  const viewer = session && {
    id: session.user.id,
    isAdmin: Boolean(session.user.isAdmin),
    isMaintainer: await isMaintainer(db, {
      curriculumId: proposal.curriculumId,
      userId: session.user.id,
    }),
  };
  const isOpen = proposal.status === "open";
  const isAuthor = viewer?.id === proposal.author.id;
  const verdict =
    proposal.reviews.find(({ reviewer }) => reviewer.id === viewer?.id)
      ?.verdict ?? null;

  return (
    <main className="mx-auto flex w-full max-w-310 min-w-0 flex-col gap-6 px-4 sm:px-6">
      <header className="flex flex-col gap-2">
        <Link
          href={`/curriculums/${proposal.curriculumId}/proposals`}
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
          @{proposal.author.username} la envió el{" "}
          {dateFormat.format(proposal.createdAt)}
          {proposal.updatedAt > proposal.createdAt &&
            ` y la actualizó el ${dateFormat.format(proposal.updatedAt)}`}
        </p>
        {proposal.description && (
          <p className="max-w-prose text-sm whitespace-pre-line">
            {proposal.description}
          </p>
        )}
      </header>
      <ProposalState proposal={proposal} isAuthor={isAuthor} />
      {isOpen && viewer && !proposal.isArchived && (
        <ProposalActions
          proposalId={proposal.id}
          canApprove={canApprove({ authorId: proposal.author.id }, viewer)}
          canClose={isAuthor || viewer.isMaintainer || viewer.isAdmin}
          canUpdate={isAuthor}
          isMergeable={proposal.merge?.state === "mergeable"}
        />
      )}
      <div className="flex h-[70dvh] min-h-0 overflow-hidden rounded-md border">
        <RevisionDiff base={proposal.base} revision={proposal.proposed} />
      </div>
      <div className="grid gap-8 pb-8 md:grid-cols-[2fr_1fr]">
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Comentarios</h2>
          <ProposalComments comments={proposal.comments} />
          {viewer ? <CommentForm proposalId={proposal.id} /> : <SignInPrompt />}
        </section>
        <ProposalReviews
          proposalId={proposal.id}
          reviews={proposal.reviews}
          verdict={verdict}
          canReview={isOpen && viewer !== null && !isAuthor}
        />
      </div>
    </main>
  );
}
