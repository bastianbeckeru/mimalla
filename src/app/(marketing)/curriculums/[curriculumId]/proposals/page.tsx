import type { Metadata } from "next";
import ProposalList from "@/components/proposals/proposal-list";
import { settleListedProposals } from "@/server/community-approval";
import { db } from "@/server/db/client";
import { isEntityId } from "@/server/db/columns";
import { listCurriculumProposals } from "@/server/db/queries/proposals";

export const metadata: Metadata = { title: "Propuestas · Mi Malla" };

export default async function CurriculumProposalsPage({
  params,
}: {
  params: Promise<{ curriculumId: string }>;
}) {
  const { curriculumId } = await params;
  if (!isEntityId("curriculum", curriculumId)) return null;
  await settleListedProposals({ curriculumId });
  const proposals = await listCurriculumProposals(db, curriculumId);
  const open = proposals.filter(({ status }) => status === "open");
  const resolved = proposals.filter(({ status }) => status !== "open");

  return (
    <div className="flex flex-col gap-6">
      <p className="text-muted-foreground text-sm">
        Para proponer cambios, abre la malla y elige «Editar esta malla».
      </p>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Abiertas</h2>
        {open.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No hay propuestas abiertas.
          </p>
        ) : (
          <ProposalList proposals={open} showCurriculum={false} />
        )}
      </section>
      {resolved.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Aprobadas y cerradas</h2>
          <ProposalList proposals={resolved} showCurriculum={false} />
        </section>
      )}
    </div>
  );
}
