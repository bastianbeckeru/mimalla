import { mergeCurriculums } from "@/curriculum/revisions";
import type { Verdict } from "@/types/contributions";
import type { Curriculum } from "@/types/curriculum";

const DAY_MS = 24 * 60 * 60 * 1000;
export const COMMUNITY_WAIT_DAYS = 14;
const ELIGIBLE_ACCOUNT_DAYS = 7;
export const COMMUNITY_APPROVALS = 2;

type Reviewer = { id: string; createdAt: Date; hasMergedProposal: boolean };

type Review = {
  verdict: Verdict;
  reviewer: Reviewer;
};

type Answered = { updatedAt: Date; answeredAt: Date | null };

type WaitingProposal = Answered & { authorId: string; reviews: Review[] };

type Approver = { id: string; isAdmin: boolean; isMaintainer: boolean };

type MergeSides = {
  baseRevisionId: string;
  currentRevisionId: string;
  base: Curriculum;
  proposed: Curriculum;
  current: Curriculum;
};

const daysBefore = (date: Date, days: number) =>
  new Date(date.getTime() - days * DAY_MS);

export function isEligibleReviewer(reviewer: Reviewer, now: Date) {
  return (
    reviewer.hasMergedProposal ||
    reviewer.createdAt <= daysBefore(now, ELIGIBLE_ACCOUNT_DAYS)
  );
}

export function communityApprovalDate({ updatedAt, answeredAt }: Answered) {
  const since = answeredAt && answeredAt > updatedAt ? answeredAt : updatedAt;
  return daysBefore(since, -COMMUNITY_WAIT_DAYS);
}

export function countsTowardCommunityApproval(
  { verdict, reviewer }: Review,
  authorId: string,
  now: Date,
) {
  return (
    verdict === "approval" &&
    reviewer.id !== authorId &&
    isEligibleReviewer(reviewer, now)
  );
}

export function isCommunityApproved(
  { authorId, reviews, ...answered }: WaitingProposal,
  now: Date,
) {
  if (communityApprovalDate(answered) > now) return false;
  if (reviews.some(({ verdict }) => verdict === "objection")) return false;
  const approvals = reviews.filter((review) =>
    countsTowardCommunityApproval(review, authorId, now),
  );
  return approvals.length >= COMMUNITY_APPROVALS;
}

export function canApprove(
  { authorId }: { authorId: string },
  { id, isAdmin, isMaintainer }: Approver,
) {
  return isMaintainer || (isAdmin && id !== authorId);
}

export function planMerge({
  baseRevisionId,
  currentRevisionId,
  base,
  proposed,
  current,
}: MergeSides) {
  if (baseRevisionId === currentRevisionId)
    return { ok: true as const, curriculum: proposed };
  return mergeCurriculums({ base, ours: proposed, theirs: current });
}
