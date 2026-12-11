"use server";

import { refresh, updateTag } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/server/auth";
import { CATALOG_TAG } from "@/server/catalog";
import { db } from "@/server/db/client";
import {
  approveProposal,
  closeProposal,
  commentOnProposal,
  reviewProposal,
} from "@/server/db/queries/reviews";
import { REVIEW_VERDICTS } from "@/server/db/schema/collaboration";
import type { Verdict } from "@/types/contributions";

type ActionResult = { ok: true } | { ok: false; reason: string };

const proposalIdSchema = z.string().min(1).max(64);

const verdictSchema = z.enum(REVIEW_VERDICTS).nullable();

const commentSchema = z
  .string()
  .trim()
  .min(1, "Escribe un comentario.")
  .max(2000, "El comentario puede tener hasta 2000 caracteres.");

async function asSignedIn<T>(
  schema: z.ZodType<T>,
  input: unknown,
  work: (userId: string, data: T) => Promise<ActionResult>,
): Promise<ActionResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session)
    return { ok: false, reason: "Tu sesión expiró. Vuelve a iniciar sesión." };
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      reason: parsed.error.issues[0]?.message ?? "Revisa los datos del envío.",
    };
  const result = await work(session.user.id, parsed.data);
  if (result.ok) refresh();
  return result;
}

export async function approve(proposalId: string) {
  return asSignedIn(proposalIdSchema, proposalId, async (userId, id) => {
    const result = await approveProposal(db, { proposalId: id, userId });
    if (result.ok) updateTag(CATALOG_TAG);
    return result.ok ? { ok: true } : result;
  });
}

export async function close(proposalId: string) {
  return asSignedIn(proposalIdSchema, proposalId, (userId, id) =>
    closeProposal(db, { proposalId: id, userId }),
  );
}

export async function review(proposalId: string, verdict: Verdict | null) {
  return asSignedIn(
    z.object({ proposalId: proposalIdSchema, verdict: verdictSchema }),
    { proposalId, verdict },
    (reviewerId, data) => reviewProposal(db, { ...data, reviewerId }),
  );
}

export async function comment(proposalId: string, body: string) {
  return asSignedIn(
    z.object({ proposalId: proposalIdSchema, body: commentSchema }),
    { proposalId, body },
    (authorId, data) => commentOnProposal(db, { ...data, authorId }),
  );
}
