import Link from "next/link";
import ProposalStatus from "@/components/proposals/proposal-status";
import type { ProposalStatus as Status } from "@/types/contributions";

const dateFormat = new Intl.DateTimeFormat("es", { dateStyle: "medium" });

export default function OwnProposals({
  proposals,
}: {
  proposals: {
    id: string;
    title: string;
    status: Status;
    createdAt: Date;
    programName: string;
    institutionName: string;
    effectiveYear: number;
  }[];
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Mis propuestas</h2>
      {proposals.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Aún no propones cambios. Abre una malla del catálogo y elige «Editar
          esta malla».
        </p>
      ) : (
        <ul className="flex flex-col divide-y rounded-lg border">
          {proposals.map((proposal) => (
            <li key={proposal.id}>
              <Link
                href={`/proposals/${proposal.id}`}
                className="hover:bg-muted flex items-center gap-3 px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {proposal.title}
                  </p>
                  <p className="text-muted-foreground truncate text-xs">
                    {proposal.programName} {proposal.effectiveYear} ·{" "}
                    {proposal.institutionName} ·{" "}
                    {dateFormat.format(proposal.createdAt)}
                  </p>
                </div>
                <ProposalStatus status={proposal.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
