"use server";

import { headers } from "next/headers";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import {
  type ChangeUsernameResult,
  changeUsername,
} from "@/server/db/queries/users";

export async function changeOwnUsername(
  _previous: ChangeUsernameResult | null,
  formData: FormData,
): Promise<ChangeUsernameResult> {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session)
    return { ok: false, reason: "Tu sesión expiró. Vuelve a iniciar sesión." };

  const result = await changeUsername(
    db,
    session.user.id,
    String(formData.get("username") ?? ""),
  );
  if (result.ok)
    await auth.api.getSession({
      headers: requestHeaders,
      query: { disableCookieCache: true },
    });
  return result;
}
