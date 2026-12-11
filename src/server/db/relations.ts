import { defineRelations } from "drizzle-orm";
import * as schema from "@/server/db/schema";

export const relations = defineRelations(schema, (r) => ({
  user: {
    sessions: r.many.session({ from: r.user.id, to: r.session.userId }),
    accounts: r.many.account({ from: r.user.id, to: r.account.userId }),
    proposals: r.many.proposal({
      from: r.user.id,
      to: r.proposal.authorId,
      alias: "proposal_author",
    }),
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
      alias: "proposal_author",
    }),
    resolvedBy: r.one.user({
      from: r.proposal.resolvedById,
      to: r.user.id,
      alias: "proposal_resolved_by",
    }),
    mergedRevision: r.one.revision({
      from: r.proposal.mergedRevisionId,
      to: r.revision.id,
      alias: "proposal_merged_revision",
    }),
    reviews: r.many.proposalReview({
      from: r.proposal.id,
      to: r.proposalReview.proposalId,
    }),
    comments: r.many.comment({
      from: r.proposal.id,
      to: r.comment.proposalId,
    }),
  },
  proposalReview: {
    proposal: r.one.proposal({
      from: r.proposalReview.proposalId,
      to: r.proposal.id,
      optional: false,
    }),
    reviewer: r.one.user({
      from: r.proposalReview.reviewerId,
      to: r.user.id,
      optional: false,
    }),
  },
  comment: {
    proposal: r.one.proposal({
      from: r.comment.proposalId,
      to: r.proposal.id,
      optional: false,
    }),
    author: r.one.user({
      from: r.comment.authorId,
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
    mergedProposals: r.many.proposal({
      from: r.revision.id,
      to: r.proposal.mergedRevisionId,
      alias: "proposal_merged_revision",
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
