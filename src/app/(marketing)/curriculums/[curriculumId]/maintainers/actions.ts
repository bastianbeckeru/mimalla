"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { CATALOG_TAG } from "@/server/catalog";
import { db } from "@/server/db/client";
import {
  addMaintainer,
  replaceMaintainer,
  stopMaintaining,
} from "@/server/db/queries/maintainers";
import { asSignedIn } from "@/server/signed-in-action";

const idSchema = z.string().min(1).max(64);

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .transform((username) => username.replace(/^@/, ""))
  .pipe(
    z
      .string()
      .min(1, "Escribe un nombre de usuario.")
      .max(30, "Ese nombre de usuario es demasiado largo."),
  );

function refreshCatalogIf<T extends { ok: boolean }>(result: T) {
  if (result.ok) updateTag(CATALOG_TAG);
  return result;
}

export async function add(curriculumId: string, username: string) {
  return asSignedIn(
    z.object({ curriculumId: idSchema, username: usernameSchema }),
    { curriculumId, username },
    async (actorId, data) =>
      refreshCatalogIf(await addMaintainer(db, { ...data, actorId })),
  );
}

export async function leave(curriculumId: string) {
  return asSignedIn(idSchema, curriculumId, async (userId, id) =>
    refreshCatalogIf(await stopMaintaining(db, { curriculumId: id, userId })),
  );
}

export async function replace(
  curriculumId: string,
  maintainerId: string,
  username: string,
) {
  return asSignedIn(
    z.object({
      curriculumId: idSchema,
      maintainerId: idSchema,
      username: usernameSchema,
    }),
    { curriculumId, maintainerId, username },
    async (actorId, data) =>
      refreshCatalogIf(
        await replaceMaintainer(db, { ...data, actorId }, new Date()),
      ),
  );
}
