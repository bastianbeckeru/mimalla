import { defineRelations } from "drizzle-orm";
import * as schema from "@/server/db/schema";

export const relations = defineRelations(schema, (r) => ({
  user: {
    sessions: r.many.session({ from: r.user.id, to: r.session.userId }),
    accounts: r.many.account({ from: r.user.id, to: r.account.userId }),
  },
  session: {
    user: r.one.user({
      from: r.session.userId,
      to: r.user.id,
      optional: false,
    }),
  },
  account: {
    user: r.one.user({
      from: r.account.userId,
      to: r.user.id,
      optional: false,
    }),
  },
  institution: {
    programs: r.many.program({
      from: r.institution.id,
      to: r.program.institutionId,
    }),
  },
  program: {
    institution: r.one.institution({
      from: r.program.institutionId,
      to: r.institution.id,
      optional: false,
    }),
  },
}));
