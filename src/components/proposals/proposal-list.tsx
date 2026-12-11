import Link from "next/link";
import ProposalStatus from "@/components/proposals/proposal-status";
import type { ProposalStatus as Status } from "@/types/contributions";

const dateFormat = new Intl.DateTimeFormat("es", { dateStyle: "medium" });

type ListedProposal = {
  id: string;
  title: string;
  status: Status;
  updatedAt: Date;
  author: { username: string };
  programName: string;
  institutionName: string;
  effectiveYear: number;
};

export default function ProposalList({
  proposals,
  showCurriculum,
}: {
  proposals: ListedProposal[];
  showCurriculum: boolean;
}) {
  return (
    <ul className="flex flex-col divide-y rounded-lg border">
      {proposals.map((proposal) => (
        <li key={proposal.id}>
          <Link
            href={`/proposals/${proposal.id}`}
            className="hover:bg-muted flex items-center gap-3 px-3 py-2.5"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{proposal.title}</p>
              <p className="text-muted-foreground truncate text-xs">
                {showCurriculum
                  ? `${proposal.programName} ${proposal.effectiveYear} · ${proposal.institutionName}`
                  : `@${proposal.author.username}`}{" "}
                · {dateFormat.format(proposal.updatedAt)}
              </p>
            </div>
            <ProposalStatus status={proposal.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
