import type { ComponentProps } from "react";
import ProposalList from "@/components/proposals/proposal-list";

export default function OwnProposals({
  proposals,
}: {
  proposals: ComponentProps<typeof ProposalList>["proposals"];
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
        <ProposalList proposals={proposals} showCurriculum />
      )}
    </section>
  );
}
