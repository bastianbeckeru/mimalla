"use server";

import { updateTag } from "next/cache";
import { headers } from "next/headers";
import type { z } from "zod";
import { auth } from "@/server/auth";
import { CATALOG_TAG, getCurrentRevision } from "@/server/catalog";
import { db } from "@/server/db/client";
import {
  proposeChanges,
  publishCurriculum,
  updateProposal,
} from "@/server/db/queries/contributions";
import { isMaintainer } from "@/server/db/queries/submissions";
import type {
  ContributionResult,
  ContributionTarget,
  ProposalRequest,
  ProposalUpdateRequest,
  PublishRequest,
} from "@/types/contributions";
import {
  proposalSchema,
  proposalUpdateSchema,
  publishSchema,
} from "@/utils/contribution-requests";

async function refreshSessionCookie(requestHeaders: Headers) {
  await auth.api.getSession({
    headers: requestHeaders,
    query: { disableCookieCache: true },
  });
}

async function contribute<T>(
  schema: z.ZodType<T>,
  input: unknown,
  save: (authorId: string, request: T) => Promise<ContributionResult>,
): Promise<ContributionResult> {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session)
    return { ok: false, reason: "Tu sesión expiró. Vuelve a iniciar sesión." };
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      reason: parsed.error.issues[0]?.message ?? "Revisa los datos del envío.",
    };

  const result = await save(session.user.id, parsed.data);
  if (result.ok && !("proposalId" in result)) updateTag(CATALOG_TAG);
  if (result.ok && !session.user.contentLicenseAcceptedAt)
    await refreshSessionCookie(requestHeaders);
  return result;
}

export async function publishFromBuilder(request: PublishRequest) {
  return contribute(publishSchema, request, (authorId, data) =>
    publishCurriculum(db, { ...data, authorId }),
  );
}

export async function proposeFromBuilder(request: ProposalRequest) {
  return contribute(proposalSchema, request, (authorId, data) =>
    proposeChanges(db, { ...data, authorId }),
  );
}

export async function updateFromBuilder(request: ProposalUpdateRequest) {
  return contribute(proposalUpdateSchema, request, (authorId, data) =>
    updateProposal(db, { ...data, authorId }),
  );
}

export async function findContributionTarget(
  curriculumId: string,
): Promise<ContributionTarget | null> {
  if (typeof curriculumId !== "string") return null;
  const revision = await getCurrentRevision(curriculumId);
  if (!revision) return null;
  const session = await auth.api.getSession({ headers: await headers() });
  return {
    revisionId: revision.revisionId,
    file: revision.file,
    isMaintainer: session
      ? await isMaintainer(db, { curriculumId, userId: session.user.id })
      : false,
  };
}
