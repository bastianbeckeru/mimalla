"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { CATALOG_TAG } from "@/server/catalog";
import { db } from "@/server/db/client";
import {
  approveProposal,
  closeProposal,
  commentOnProposal,
  reviewProposal,
} from "@/server/db/queries/reviews";
import { REVIEW_VERDICTS } from "@/server/db/schema/collaboration";
import { asSignedIn } from "@/server/signed-in-action";
import type { Verdict } from "@/types/contributions";

const proposalIdSchema = z.string().min(1).max(64);

const verdictSchema = z.enum(REVIEW_VERDICTS).nullable();

const commentSchema = z
  .string()
  .trim()
  .min(1, "Escribe un comentario.")
  .max(2000, "El comentario puede tener hasta 2000 caracteres.");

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
