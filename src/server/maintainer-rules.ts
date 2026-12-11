const DAY_MS = 24 * 60 * 60 * 1000;
export const INACTIVE_DAYS = 60;

export type Activity = {
  maintainingSince: Date;
  answeredAt: Date | null;
  commentedAt: Date | null;
  revisedAt: Date | null;
};

export function lastActiveAt({
  maintainingSince,
  answeredAt,
  commentedAt,
  revisedAt,
}: Activity) {
  return [answeredAt, commentedAt, revisedAt].reduce<Date>(
    (latest, date) => (date && date > latest ? date : latest),
    maintainingSince,
  );
}

export function isReplaceable(
  activity: Activity,
  waitingProposals: number,
  now: Date,
) {
  const inactiveSince = new Date(now.getTime() - INACTIVE_DAYS * DAY_MS);
  return waitingProposals > 0 && lastActiveAt(activity) <= inactiveSince;
}

export const INVITATION_PROPOSALS = 3;

type Actor = { isAdmin: boolean; isMaintainer: boolean };

type Contributor = { mergedProposals: number; isMaintainer: boolean };

export function canAddMaintainer({ isAdmin, isMaintainer }: Actor) {
  return isAdmin || isMaintainer;
}

export function isInvitable({ mergedProposals, isMaintainer }: Contributor) {
  return !isMaintainer && mergedProposals >= INVITATION_PROPOSALS;
}

export function canStepIn({ mergedProposals, isMaintainer }: Contributor) {
  return !isMaintainer && mergedProposals > 0;
}

export function canLeave(maintainerCount: number) {
  return maintainerCount > 1;
}
