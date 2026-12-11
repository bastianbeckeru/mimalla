import { and, count, eq, gt, max } from "drizzle-orm";
import { readRevisionContent, readRevisionDraft } from "@/curriculum/import";
import type { Database } from "@/server/db/database";
import {
  dayAgo,
  findCatalogDetails,
  insertRevision,
  isMaintainer,
  lockCurriculum,
  toMessage,
  toRevisionContent,
} from "@/server/db/queries/submissions";
import { refuse, unlessRefused } from "@/server/db/refusal";
import {
  comment,
  curriculum,
  maintainer,
  proposal,
  proposalReview,
} from "@/server/db/schema";
import {
  COMMUNITY_WAIT_DAYS,
  canApprove,
  isCommunityApproved,
  planMerge,
} from "@/server/proposal-rules";
import type { Verdict } from "@/types/contributions";

const DAILY_COMMENTS = 50;
const DAY_MS = 24 * 60 * 60 * 1000;
const NOT_FOUND = "Esta propuesta no existe.";
const CONFLICTS =
  "Esta propuesta choca con cambios que recibió la malla después de enviarla. Su autor debe actualizarla antes de aprobarla.";

type ProposalAction = { proposalId: string; userId: string };

type ReviewRequest = {
  proposalId: string;
  reviewerId: string;
  verdict: Verdict | null;
};

type CommentRequest = { proposalId: string; authorId: string; body: string };

type Settling = { curriculumId: string } | { authorId: string };

async function lockOpenProposal(db: Database, proposalId: string) {
  const found = await db.query.proposal.findFirst({
    columns: { curriculumId: true },
    where: { id: proposalId },
  });
  if (!found) refuse(NOT_FOUND);
  const target = await lockCurriculum(
    db,
    eq(curriculum.id, found.curriculumId),
  );
  const [locked] = await db
    .select()
    .from(proposal)
    .where(eq(proposal.id, proposalId))
    .for("update");
  if (!target || !locked) throw new Error(`Proposal ${proposalId} vanished`);
  if (locked.status !== "open") refuse("Esta propuesta ya no está abierta.");
  return { target, proposal: locked };
}

type LockedProposal = Awaited<ReturnType<typeof lockOpenProposal>>;

async function findRevision(db: Database, id: string) {
  const found = await db.query.revision.findFirst({
    columns: { id: true, content: true, contentHash: true },
    where: { id },
  });
  if (!found) throw new Error(`Revision ${id} was not found`);
  return found;
}

async function mergeLocked(
  db: Database,
  { target, proposal: locked }: LockedProposal,
  resolvedById: string | null,
) {
  if (target.status === "archived")
    refuse("Esta malla fue archivada y ya no recibe cambios.");
  if (!target.currentRevisionId)
    throw new Error(`Curriculum ${target.id} has no current revision`);
  const current = await findRevision(db, target.currentRevisionId);
  const base = await findRevision(db, locked.baseRevisionId);
  const draft = readRevisionDraft(locked.content);
  const plan = planMerge({
    baseRevisionId: base.id,
    currentRevisionId: current.id,
    base: readRevisionContent(base.content),
    proposed: draft.curriculum,
    current: readRevisionContent(current.content),
  });
  if (!plan.ok) refuse(CONFLICTS);
  const revised = toRevisionContent(draft, plan.curriculum);
  const mergedRevisionId =
    revised.contentHash === current.contentHash
      ? current.id
      : await insertRevision(db, {
          curriculumId: target.id,
          parentRevisionId: current.id,
          ...revised,
          authorId: locked.authorId,
          message: toMessage(locked, "Propuesta aprobada"),
        });
  await db
    .update(proposal)
    .set({
      status: "merged",
      resolvedAt: new Date(),
      resolvedById,
      mergedRevisionId,
    })
    .where(eq(proposal.id, locked.id));
  return (await findCatalogDetails(db, target.id)).path;
}

async function findApprover(
  db: Database,
  { proposalId, userId }: ProposalAction,
) {
  const found = await db.query.user.findFirst({
    columns: { id: true, isAdmin: true },
    where: { id: userId },
  });
  if (!found) refuse("Tu cuenta no existe. Vuelve a iniciar sesión.");
  const reviewed = await db.query.proposal.findFirst({
    columns: { curriculumId: true },
    where: { id: proposalId },
  });
  if (!reviewed) refuse(NOT_FOUND);
  return {
    ...found,
    isMaintainer: await isMaintainer(db, {
      curriculumId: reviewed.curriculumId,
      userId,
    }),
  };
}

export async function approveProposal(db: Database, action: ProposalAction) {
  return unlessRefused(() =>
    db.transaction(async (tx) => {
      const approver = await findApprover(tx, action);
      const locked = await lockOpenProposal(tx, action.proposalId);
      if (!canApprove(locked.proposal, approver))
        refuse(
          locked.proposal.authorId === action.userId
            ? "No puedes aprobar tu propia propuesta."
            : "Solo quienes mantienen esta malla pueden aprobar sus propuestas.",
        );
      const path = await mergeLocked(tx, locked, action.userId);
      return { ok: true as const, path };
    }),
  );
}

export async function closeProposal(db: Database, action: ProposalAction) {
  return unlessRefused(() =>
    db.transaction(async (tx) => {
      const closer = await findApprover(tx, action);
      const locked = await lockOpenProposal(tx, action.proposalId);
      const isAuthor = locked.proposal.authorId === action.userId;
      if (!isAuthor && !closer.isMaintainer && !closer.isAdmin)
        refuse(
          "Solo su autor y quienes mantienen esta malla pueden cerrar esta propuesta.",
        );
      await tx
        .update(proposal)
        .set({
          status: "closed",
          resolvedAt: new Date(),
          resolvedById: action.userId,
        })
        .where(eq(proposal.id, action.proposalId));
      return { ok: true as const };
    }),
  );
}

export async function reviewProposal(
  db: Database,
  { proposalId, reviewerId, verdict }: ReviewRequest,
) {
  return unlessRefused(() =>
    db.transaction(async (tx) => {
      const { proposal: locked } = await lockOpenProposal(tx, proposalId);
      if (locked.authorId === reviewerId)
        refuse("No puedes aprobar ni objetar tu propia propuesta.");
      const where = and(
        eq(proposalReview.proposalId, proposalId),
        eq(proposalReview.reviewerId, reviewerId),
      );
      if (verdict === null) await tx.delete(proposalReview).where(where);
      else
        await tx
          .insert(proposalReview)
          .values({ proposalId, reviewerId, verdict })
          .onConflictDoUpdate({
            target: [proposalReview.proposalId, proposalReview.reviewerId],
            set: { verdict, createdAt: new Date() },
          });
      return { ok: true as const };
    }),
  );
}

async function countCommentedToday(db: Database, authorId: string) {
  const [row] = await db
    .select({ value: count() })
    .from(comment)
    .where(
      and(eq(comment.authorId, authorId), gt(comment.createdAt, dayAgo())),
    );
  return row?.value ?? 0;
}

export async function commentOnProposal(
  db: Database,
  { proposalId, authorId, body }: CommentRequest,
) {
  return unlessRefused(async () => {
    const found = await db.query.proposal.findFirst({
      columns: { id: true },
      where: { id: proposalId },
    });
    if (!found) refuse(NOT_FOUND);
    if ((await countCommentedToday(db, authorId)) >= DAILY_COMMENTS)
      refuse(
        `Puedes comentar hasta ${DAILY_COMMENTS} veces por día. Vuelve a intentarlo mañana.`,
      );
    await db.insert(comment).values({ proposalId, authorId, body });
    return { ok: true as const };
  });
}

export async function findLastAnswer(db: Database, proposalId: string) {
  const [row] = await db
    .select({ answeredAt: max(comment.createdAt) })
    .from(comment)
    .innerJoin(proposal, eq(proposal.id, comment.proposalId))
    .innerJoin(
      maintainer,
      and(
        eq(maintainer.curriculumId, proposal.curriculumId),
        eq(maintainer.userId, comment.authorId),
      ),
    )
    .where(eq(comment.proposalId, proposalId));
  return row?.answeredAt ?? null;
}

async function readWaitingProposal(db: Database, proposalId: string) {
  const found = await db.query.proposal.findFirst({
    columns: { authorId: true, updatedAt: true, status: true },
    where: { id: proposalId },
    with: {
      reviews: {
        columns: { verdict: true },
        with: {
          reviewer: {
            columns: { id: true, createdAt: true },
            with: {
              proposals: {
                columns: { id: true },
                where: { status: "merged" },
                limit: 1,
              },
            },
          },
        },
      },
    },
  });
  if (!found) return null;
  return {
    ...found,
    answeredAt: await findLastAnswer(db, proposalId),
    reviews: found.reviews.map(({ verdict, reviewer }) => ({
      verdict,
      reviewer: {
        id: reviewer.id,
        createdAt: reviewer.createdAt,
        hasMergedProposal: reviewer.proposals.length > 0,
      },
    })),
  };
}

export async function settleProposal(
  db: Database,
  proposalId: string,
  now: Date,
) {
  const isDue = async (reader: Database) => {
    const waiting = await readWaitingProposal(reader, proposalId);
    return waiting?.status === "open" && isCommunityApproved(waiting, now);
  };
  if (!(await isDue(db))) return false;
  const result = await unlessRefused(() =>
    db.transaction(async (tx) => {
      const locked = await lockOpenProposal(tx, proposalId);
      if (!(await isDue(tx))) refuse("The community approval no longer holds");
      await mergeLocked(tx, locked, null);
      return { ok: true as const };
    }),
  );
  return result.ok;
}

export async function settleDueProposals(
  db: Database,
  settling: Settling,
  now: Date,
) {
  const due = await db.query.proposal.findMany({
    columns: { id: true },
    where: {
      ...settling,
      status: "open",
      updatedAt: {
        lte: new Date(now.getTime() - COMMUNITY_WAIT_DAYS * DAY_MS),
      },
    },
  });
  let settled = 0;
  for (const { id } of due) if (await settleProposal(db, id, now)) settled++;
  return settled;
}
