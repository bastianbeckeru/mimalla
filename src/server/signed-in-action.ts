import { refresh } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/server/auth";
import type { ActionResult } from "@/types/contributions";

export const entityIdSchema = z.string().min(1).max(64);

export async function asSignedIn<T>(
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
