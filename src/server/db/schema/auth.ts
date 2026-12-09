import {
  boolean,
  index,
  snakeCase,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { pk } from "@/server/db/columns";

const createdAt = () =>
  timestamp({ withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const user = snakeCase.table("user", {
  id: pk("user"),
  name: text().notNull(),
  email: text().notNull().unique("user_email_key"),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  username: text().notNull().unique("user_username_key"),
  isAdmin: boolean().notNull().default(false),
  contentLicenseAcceptedAt: timestamp({ withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = snakeCase.table(
  "session",
  {
    id: pk("session"),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    token: text().notNull().unique("session_token_key"),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ipAddress: text(),
    userAgent: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = snakeCase.table(
  "account",
  {
    id: pk("account"),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accountId: text().notNull(),
    providerId: text().notNull(),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp({ withTimezone: true }),
    refreshTokenExpiresAt: timestamp({ withTimezone: true }),
    scope: text(),
    password: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = snakeCase.table("verification", {
  id: pk("verification"),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
