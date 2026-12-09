import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/server/db/client";
import { generateId, isEntity } from "@/server/db/columns";
import { findAvailableUsername } from "@/server/db/queries/users";
import * as schema from "@/server/db/schema";

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema, transaction: true }),
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
      prompt: "select_account",
      overrideUserInfoOnSignIn: true,
    },
  },
  user: {
    additionalFields: {
      username: { type: "string", required: false, input: false },
      isAdmin: { type: "boolean", defaultValue: false, input: false },
      contentLicenseAcceptedAt: { type: "date", required: false, input: false },
    },
  },
  session: {
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (newUser) => ({
          data: {
            ...newUser,
            username: await findAvailableUsername(db, newUser.name),
          },
        }),
      },
    },
  },
  advanced: {
    database: {
      generateId: ({ model }) => {
        if (!isEntity(model)) throw new Error(`No id prefix for ${model}`);
        return generateId(model);
      },
    },
  },
  disabledPaths: ["/update-user"],
  plugins: [nextCookies()],
});
