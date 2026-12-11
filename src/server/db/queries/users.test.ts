import { describe, expect, test } from "bun:test";
import {
  changeUsername,
  findAvailableUsername,
  findUserByEmail,
  grantAdmin,
} from "@/server/db/queries/users";
import { user } from "@/server/db/schema";
import { createTestDatabase } from "@/test/database";

async function insertUser(
  db: Awaited<ReturnType<typeof createTestDatabase>>,
  fields: { email: string; username: string },
) {
  const [inserted] = await db
    .insert(user)
    .values({ name: "Test", ...fields })
    .returning();
  if (!inserted) throw new Error("User was not saved");
  return inserted;
}

describe("findAvailableUsername", () => {
  test("suggests the Google name without accents, spaces or capitals", async () => {
    const db = await createTestDatabase();
    expect(await findAvailableUsername(db, "Bastián Becker")).toBe(
      "bastian-becker",
    );
  });

  test("adds a number when the name is taken", async () => {
    const db = await createTestDatabase();
    await insertUser(db, { email: "a@example.com", username: "ana" });
    await insertUser(db, { email: "b@example.com", username: "ana-2" });
    expect(await findAvailableUsername(db, "Ana")).toBe("ana-3");
  });

  test("falls back to a generic name when the name has no usable letters", async () => {
    const db = await createTestDatabase();
    expect(await findAvailableUsername(db, "李")).toBe("usuario");
  });
});

describe("changeUsername", () => {
  test("saves a valid username in lower case", async () => {
    const db = await createTestDatabase();
    const { id } = await insertUser(db, {
      email: "a@example.com",
      username: "ana",
    });
    expect(await changeUsername(db, id, "Ana_Maria")).toEqual({
      ok: true,
      username: "ana_maria",
    });
  });

  test("rejects a username another user has", async () => {
    const db = await createTestDatabase();
    await insertUser(db, { email: "a@example.com", username: "ana" });
    const { id } = await insertUser(db, {
      email: "b@example.com",
      username: "bea",
    });
    expect(await changeUsername(db, id, "ana")).toEqual({
      ok: false,
      reason: "Ese nombre de usuario ya está en uso.",
    });
  });

  test("rejects a username with spaces or too short", async () => {
    const db = await createTestDatabase();
    const { id } = await insertUser(db, {
      email: "a@example.com",
      username: "ana",
    });
    expect((await changeUsername(db, id, "a b")).ok).toBe(false);
    expect((await changeUsername(db, id, "ab")).ok).toBe(false);
  });
});

describe("findUserByEmail", () => {
  test("finds a user whatever the case of the email", async () => {
    const db = await createTestDatabase();
    const { id } = await insertUser(db, {
      email: "a@example.com",
      username: "ana",
    });
    expect(await findUserByEmail(db, " A@Example.com ")).toEqual({ id });
    expect(await findUserByEmail(db, "b@example.com")).toBeUndefined();
  });
});

describe("grantAdmin", () => {
  test("makes the user with that email an admin", async () => {
    const db = await createTestDatabase();
    const { id } = await insertUser(db, {
      email: "a@example.com",
      username: "ana",
    });
    await grantAdmin(db, "A@example.com");
    const saved = await db.query.user.findFirst({ where: { id } });
    expect(saved?.isAdmin).toBe(true);
  });

  test("fails when no user has that email", async () => {
    const db = await createTestDatabase();
    expect(grantAdmin(db, "nobody@example.com")).rejects.toThrow(
      "No user signed up with nobody@example.com",
    );
  });
});
