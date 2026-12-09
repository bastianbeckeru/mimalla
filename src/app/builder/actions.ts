"use server";

import { updateTag } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/server/auth";
import { CATALOG_TAG } from "@/server/catalog";
import { db } from "@/server/db/client";
import {
  proposeChanges,
  publishCurriculum,
} from "@/server/db/queries/contributions";
import type {
  ContributionResult,
  ProposalRequest,
  PublishRequest,
} from "@/types/contributions";
import { COUNTRY_CODES } from "@/utils/countries";

const MAX_FILE_LENGTH = 2_000_000;

const contributionSchema = z.object({
  acceptLicense: z.boolean(),
  file: z.string().max(MAX_FILE_LENGTH, "El archivo es demasiado grande."),
  title: z
    .string()
    .trim()
    .max(120, "El título puede tener hasta 120 caracteres."),
  description: z
    .string()
    .trim()
    .max(5000, "La descripción puede tener hasta 5000 caracteres."),
});

const idSchema = z.strictObject({ id: z.string().min(1).max(64) });

const publishSchema = contributionSchema.extend({
  institution: z.union([
    idSchema,
    z.strictObject({
      name: z
        .string()
        .trim()
        .min(1, "Escribe el nombre de la institución.")
        .max(200),
      acronym: z.string().trim().max(30),
      country: z.enum(COUNTRY_CODES, "Elige el país de la institución."),
    }),
  ]),
  program: z.union([
    idSchema,
    z.strictObject({
      name: z
        .string()
        .trim()
        .min(1, "Escribe el nombre del programa.")
        .max(200),
      department: z.string().trim().max(200),
    }),
  ]),
});

const proposalSchema = contributionSchema.extend({
  curriculumId: z.string().min(1).max(64),
  baseRevisionId: z.string().min(1).max(64),
  title: z
    .string()
    .trim()
    .min(1, "Escribe un título para tu propuesta.")
    .max(120, "El título puede tener hasta 120 caracteres."),
});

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
  if (result.ok && result.outcome !== "proposed") updateTag(CATALOG_TAG);
  if (result.ok && !session.user.contentLicenseAcceptedAt)
    await auth.api.getSession({
      headers: requestHeaders,
      query: { disableCookieCache: true },
    });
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
