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
  curriculum: {
    program: r.one.program({
      from: r.curriculum.programId,
      to: r.program.id,
      optional: false,
    }),
    currentRevision: r.one.revision({
      from: r.curriculum.currentRevisionId,
      to: r.revision.id,
      alias: "current_revision",
    }),
    verifiedRevision: r.one.revision({
      from: r.curriculum.verifiedRevisionId,
      to: r.revision.id,
      alias: "verified_revision",
    }),
    revisions: r.many.revision({
      from: r.curriculum.id,
      to: r.revision.curriculumId,
      alias: "curriculum_revisions",
    }),
    maintainers: r.many.maintainer({
      from: r.curriculum.id,
      to: r.maintainer.curriculumId,
    }),
    proposals: r.many.proposal({
      from: r.curriculum.id,
      to: r.proposal.curriculumId,
    }),
  },
  maintainer: {
    curriculum: r.one.curriculum({
      from: r.maintainer.curriculumId,
      to: r.curriculum.id,
      optional: false,
    }),
    user: r.one.user({
      from: r.maintainer.userId,
      to: r.user.id,
      optional: false,
    }),
  },
  proposal: {
    curriculum: r.one.curriculum({
      from: r.proposal.curriculumId,
      to: r.curriculum.id,
      optional: false,
    }),
    baseRevision: r.one.revision({
      from: r.proposal.baseRevisionId,
      to: r.revision.id,
      optional: false,
    }),
    author: r.one.user({
      from: r.proposal.authorId,
      to: r.user.id,
      optional: false,
    }),
  },
  revision: {
    curriculum: r.one.curriculum({
      from: r.revision.curriculumId,
      to: r.curriculum.id,
      optional: false,
      alias: "curriculum_revisions",
    }),
    author: r.one.user({
      from: r.revision.authorId,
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
    curriculums: r.many.curriculum({
      from: r.program.id,
      to: r.curriculum.programId,
    }),
    institution: r.one.institution({
      from: r.program.institutionId,
      to: r.institution.id,
      optional: false,
    }),
  },
}));
