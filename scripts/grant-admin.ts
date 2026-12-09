import { db } from "@/server/db/client";
import { grantAdmin } from "@/server/db/queries/users";

const email = process.argv[2];
if (!email) {
  console.error("Usage: bun run auth:grant-admin <email>");
  process.exit(1);
}

await grantAdmin(db, email);
console.log(`${email} is now an admin.`);
process.exit(0);
