import { and, count, eq, max } from "drizzle-orm";
import type { Database } from "@/server/db/database";
import { PERSON } from "@/server/db/queries/proposals";
import { isMaintainer, lockCurriculum } from "@/server/db/queries/submissions";
import { refuse, unlessRefused } from "@/server/db/refusal";
import {
  comment,
  curriculum,
  maintainer,
  proposal,
  revision,
} from "@/server/db/schema";
import {
  type Activity,
  canAddMaintainer,
  canLeave,
  canStepIn,
  isInvitable,
  isReplaceable,
  lastActiveAt,
} from "@/server/maintainer-rules";

type Membership = { curriculumId: string; userId: string };

type Addition = { curriculumId: string; actorId: string; username: string };

type Replacement = Addition & { maintainerId: string };

const UNKNOWN_USER = "No hay ninguna cuenta con ese nombre de usuario.";

async function lockOpenCurriculum(db: Database, curriculumId: string) {
  const target = await lockCurriculum(db, eq(curriculum.id, curriculumId));
  if (!target) refuse("Esta malla no existe.");
  if (target.status === "archived")
    refuse("Esta malla fue archivada y ya no cambia de mantenedores.");
  return target;
}

async function findActor(db: Database, { curriculumId, userId }: Membership) {
  const found = await db.query.user.findFirst({
    columns: { isAdmin: true },
    where: { id: userId },
  });
  if (!found) refuse("Tu cuenta no existe. Vuelve a iniciar sesión.");
  return {
    isAdmin: found.isAdmin,
    isMaintainer: await isMaintainer(db, { curriculumId, userId }),
  };
}

async function findUserId(db: Database, username: string) {
  const found = await db.query.user.findFirst({
    columns: { id: true },
    where: { username },
  });
  if (!found) refuse(UNKNOWN_USER);
  return found.id;
}

async function countMaintainers(db: Database, curriculumId: string) {
  const [row] = await db
    .select({ value: count() })
    .from(maintainer)
    .where(eq(maintainer.curriculumId, curriculumId));
  return row?.value ?? 0;
}

async function countWaitingProposals(db: Database, curriculumId: string) {
  const [row] = await db
    .select({ value: count() })
    .from(proposal)
    .where(
      and(eq(proposal.curriculumId, curriculumId), eq(proposal.status, "open")),
    );
  return row?.value ?? 0;
}

async function countMergedProposals(db: Database, membership: Membership) {
  const [row] = await db
    .select({ value: count() })
    .from(proposal)
    .where(
      and(
        eq(proposal.curriculumId, membership.curriculumId),
        eq(proposal.authorId, membership.userId),
        eq(proposal.status, "merged"),
      ),
    );
  return row?.value ?? 0;
}

async function findActivities(db: Database, curriculumId: string) {
  const [answers, comments, revisions] = await Promise.all([
    db
      .select({ userId: proposal.resolvedById, at: max(proposal.resolvedAt) })
      .from(proposal)
      .where(eq(proposal.curriculumId, curriculumId))
      .groupBy(proposal.resolvedById),
    db
      .select({ userId: comment.authorId, at: max(comment.createdAt) })
      .from(comment)
      .innerJoin(proposal, eq(proposal.id, comment.proposalId))
      .where(eq(proposal.curriculumId, curriculumId))
      .groupBy(comment.authorId),
    db
      .select({ userId: revision.authorId, at: max(revision.createdAt) })
      .from(revision)
      .where(eq(revision.curriculumId, curriculumId))
      .groupBy(revision.authorId),
  ]);
  const latest = (rows: { userId: string | null; at: Date | null }[]) =>
    new Map(rows.map(({ userId, at }) => [userId, at]));
  const answered = latest(answers);
  const commented = latest(comments);
  const revised = latest(revisions);
  return ({ userId, createdAt }: { userId: string; createdAt: Date }) =>
    ({
      maintainingSince: createdAt,
      answeredAt: answered.get(userId) ?? null,
      commentedAt: commented.get(userId) ?? null,
      revisedAt: revised.get(userId) ?? null,
    }) satisfies Activity;
}

export async function listMaintainers(
  db: Database,
  curriculumId: string,
  now: Date,
) {
  const [maintainers, activityOf, waitingProposals] = await Promise.all([
    db.query.maintainer.findMany({
      columns: { userId: true, createdAt: true },
      where: { curriculumId },
      with: { user: PERSON },
      orderBy: { createdAt: "asc" },
    }),
    findActivities(db, curriculumId),
    countWaitingProposals(db, curriculumId),
  ]);
  return maintainers.map((found) => {
    const activity = activityOf(found);
    return {
      user: found.user,
      since: found.createdAt,
      lastActiveAt: lastActiveAt(activity),
      isReplaceable: isReplaceable(activity, waitingProposals, now),
    };
  });
}

export async function listInvitable(db: Database, curriculumId: string) {
  const authors = await db
    .select({ userId: proposal.authorId, merged: count() })
    .from(proposal)
    .where(
      and(
        eq(proposal.curriculumId, curriculumId),
        eq(proposal.status, "merged"),
      ),
    )
    .groupBy(proposal.authorId);
  const maintainers = await db.query.maintainer.findMany({
    columns: { userId: true },
    where: { curriculumId },
  });
  const maintaining = new Set(maintainers.map(({ userId }) => userId));
  const invitable = authors.filter(({ userId, merged }) =>
    isInvitable({
      mergedProposals: merged,
      isMaintainer: maintaining.has(userId),
    }),
  );
  if (invitable.length === 0) return [];
  return db.query.user.findMany({
    ...PERSON,
    where: { id: { in: invitable.map(({ userId }) => userId) } },
    orderBy: { username: "asc" },
  });
}

export async function addMaintainer(
  db: Database,
  { curriculumId, actorId, username }: Addition,
) {
  return unlessRefused(() =>
    db.transaction(async (tx) => {
      await lockOpenCurriculum(tx, curriculumId);
      const actor = await findActor(tx, { curriculumId, userId: actorId });
      if (!canAddMaintainer(actor))
        refuse(
          "Solo quienes mantienen esta malla pueden agregar mantenedores.",
        );
      const userId = await findUserId(tx, username);
      if (await isMaintainer(tx, { curriculumId, userId }))
        refuse(`@${username} ya mantiene esta malla.`);
      await tx.insert(maintainer).values({ curriculumId, userId });
      return { ok: true as const };
    }),
  );
}

export async function stopMaintaining(db: Database, membership: Membership) {
  return unlessRefused(() =>
    db.transaction(async (tx) => {
      await lockCurriculum(tx, eq(curriculum.id, membership.curriculumId));
      if (!(await isMaintainer(tx, membership)))
        refuse("No mantienes esta malla.");
      if (!canLeave(await countMaintainers(tx, membership.curriculumId)))
        refuse(
          "Eres la única persona que mantiene esta malla. Agrega a alguien más antes de dejarla.",
        );
      await tx
        .delete(maintainer)
        .where(
          and(
            eq(maintainer.curriculumId, membership.curriculumId),
            eq(maintainer.userId, membership.userId),
          ),
        );
      return { ok: true as const };
    }),
  );
}

export async function replaceMaintainer(
  db: Database,
  { curriculumId, actorId, maintainerId, username }: Replacement,
  now: Date,
) {
  return unlessRefused(() =>
    db.transaction(async (tx) => {
      await lockOpenCurriculum(tx, curriculumId);
      const actor = await findActor(tx, { curriculumId, userId: actorId });
      if (!actor.isAdmin)
        refuse("Solo un admin puede reemplazar mantenedores.");
      const [replaced] = await tx
        .select({ userId: maintainer.userId, createdAt: maintainer.createdAt })
        .from(maintainer)
        .where(
          and(
            eq(maintainer.curriculumId, curriculumId),
            eq(maintainer.userId, maintainerId),
          ),
        );
      if (!replaced) refuse("Esa persona ya no mantiene esta malla.");
      const activityOf = await findActivities(tx, curriculumId);
      const waiting = await countWaitingProposals(tx, curriculumId);
      if (!isReplaceable(activityOf(replaced), waiting, now))
        refuse(
          "Solo se reemplaza a quien lleva 60 días sin actividad en esta malla mientras hay propuestas esperando.",
        );
      const userId = await findUserId(tx, username);
      const contributor = {
        mergedProposals: await countMergedProposals(tx, {
          curriculumId,
          userId,
        }),
        isMaintainer: await isMaintainer(tx, { curriculumId, userId }),
      };
      if (!canStepIn(contributor))
        refuse(
          contributor.isMaintainer
            ? `@${username} ya mantiene esta malla.`
            : `@${username} no tiene propuestas aprobadas en esta malla.`,
        );
      await tx
        .delete(maintainer)
        .where(
          and(
            eq(maintainer.curriculumId, curriculumId),
            eq(maintainer.userId, maintainerId),
          ),
        );
      await tx.insert(maintainer).values({ curriculumId, userId });
      return { ok: true as const };
    }),
  );
}
