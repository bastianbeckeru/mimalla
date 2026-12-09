import { eq, like, or } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/server/db/database";
import { user } from "@/server/db/schema";

const USERNAME_MAX_LENGTH = 30;
const FALLBACK_USERNAME = "usuario";

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "El nombre de usuario debe tener al menos 3 caracteres.")
  .max(
    USERNAME_MAX_LENGTH,
    `El nombre de usuario puede tener hasta ${USERNAME_MAX_LENGTH} caracteres.`,
  )
  .regex(
    /^[a-z0-9_-]+$/,
    "Usa solo letras sin tildes, números, guiones y guiones bajos.",
  );

function toUsernameBase(name: string) {
  const base = name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, USERNAME_MAX_LENGTH - 4)
    .replace(/-+$/, "");
  return base.length >= 3 ? base : FALLBACK_USERNAME;
}

export async function findAvailableUsername(db: Database, name: string) {
  const base = toUsernameBase(name);
  const taken = await db
    .select({ username: user.username })
    .from(user)
    .where(or(eq(user.username, base), like(user.username, `${base}-%`)));
  const takenUsernames = new Set(taken.map((row) => row.username));
  if (!takenUsernames.has(base)) return base;
  let suffix = 2;
  while (takenUsernames.has(`${base}-${suffix}`)) suffix++;
  return `${base}-${suffix}`;
}

export type ChangeUsernameResult =
  | { ok: true; username: string }
  | { ok: false; reason: string };

export async function changeUsername(
  db: Database,
  userId: string,
  requested: string,
): Promise<ChangeUsernameResult> {
  const parsed = usernameSchema.safeParse(requested);
  if (!parsed.success)
    return {
      ok: false,
      reason: parsed.error.issues[0]?.message ?? "Nombre de usuario inválido.",
    };
  const username = parsed.data;

  const owner = await db.query.user.findFirst({
    columns: { id: true },
    where: { username, id: { ne: userId } },
  });
  if (owner) return { ok: false, reason: USERNAME_TAKEN };

  try {
    await db.update(user).set({ username }).where(eq(user.id, userId));
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: USERNAME_TAKEN };
    throw error;
  }
  return { ok: true, username };
}

const normalizeEmail = (email: string) => email.trim().toLowerCase();

const USERNAME_TAKEN = "Ese nombre de usuario ya está en uso.";

function isUniqueViolation(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    ("code" in error && error.code === "23505") ||
    isUniqueViolation(error.cause)
  );
}

export function findUserByEmail(db: Database, email: string) {
  return db.query.user.findFirst({
    columns: { id: true },
    where: { email: normalizeEmail(email) },
  });
}

export async function hasAdmin(db: Database) {
  return Boolean(
    await db.query.user.findFirst({
      columns: { id: true },
      where: { isAdmin: true },
    }),
  );
}

export async function grantAdmin(db: Database, email: string) {
  const granted = await db
    .update(user)
    .set({ isAdmin: true })
    .where(eq(user.email, normalizeEmail(email)))
    .returning({ id: user.id });
  if (granted.length === 0) throw new Error(`No user signed up with ${email}`);
}
