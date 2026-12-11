import { CircleCheck, CircleX, GitMerge, TriangleAlert } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import ConflictList from "@/components/proposals/conflict-list";
import type { getProposal } from "@/server/db/queries/proposals";
import { COMMUNITY_APPROVALS } from "@/server/proposal-rules";

type Proposal = NonNullable<Awaited<ReturnType<typeof getProposal>>>;

const dateFormat = new Intl.DateTimeFormat("es", { dateStyle: "long" });

function Notice({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="bg-muted flex items-start gap-3 rounded-lg px-4 py-3 text-sm [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0">
      {icon}
      <div className="flex min-w-0 flex-col gap-2">{children}</div>
    </div>
  );
}

function ResolvedState({ proposal }: { proposal: Proposal }) {
  const resolvedAt = proposal.resolvedAt ?? proposal.updatedAt;
  const by = proposal.resolvedBy ? `@${proposal.resolvedBy.username}` : null;
  if (proposal.status === "closed")
    return (
      <Notice icon={<CircleX />}>
        <p>
          {by ? `${by} la cerró` : "Se cerró"} el{" "}
          {dateFormat.format(resolvedAt)}. Sus cambios no llegaron a la malla.
        </p>
      </Notice>
    );
  return (
    <Notice icon={<GitMerge className="text-success" />}>
      <p>
        {by
          ? `${by} la aprobó`
          : "Se aprobó por la comunidad, sin respuesta de quienes la mantienen,"}{" "}
        el {dateFormat.format(resolvedAt)}. Sus cambios ya están en la{" "}
        <Link
          href={`/curriculums/${proposal.curriculumId}/history`}
          className="underline underline-offset-4"
        >
          historia de la malla
        </Link>
        .
      </p>
    </Notice>
  );
}

function CommunityApproval({ proposal }: { proposal: Proposal }) {
  const approvals = proposal.reviews.filter(({ counts }) => counts).length;
  const objections = proposal.reviews.filter(
    ({ verdict }) => verdict === "objection",
  ).length;
  return (
    <p className="text-muted-foreground">
      Si nadie que mantiene la malla responde, se aprueba por la comunidad desde
      el {dateFormat.format(proposal.communityApprovalAt)} con al menos{" "}
      {COMMUNITY_APPROVALS} aprobaciones y ninguna objeción. Lleva {approvals}{" "}
      {approvals === 1 ? "aprobación" : "aprobaciones"} que cuentan
      {objections > 0 &&
        ` y ${objections} ${objections === 1 ? "objeción" : "objeciones"}`}
      .
    </p>
  );
}

export default function ProposalState({
  proposal,
  isAuthor,
}: {
  proposal: Proposal;
  isAuthor: boolean;
}) {
  if (proposal.status !== "open") return <ResolvedState proposal={proposal} />;
  if (proposal.isArchived)
    return (
      <Notice icon={<CircleX />}>
        <p>Esta malla fue archivada y ya no recibe cambios.</p>
      </Notice>
    );
  const { merge } = proposal;
  if (merge?.state === "conflicts")
    return (
      <Notice icon={<TriangleAlert className="text-warning" />}>
        <p>
          La malla recibió cambios en los mismos datos después de esta
          propuesta, así que no se puede aprobar hasta que{" "}
          {isAuthor ? "la actualices" : "su autor la actualice"}:
        </p>
        <ConflictList conflicts={merge.conflicts} current={merge.current} />
        {isAuthor && (
          <p>
            Al actualizarla en el constructor, cada conflicto empieza con tu
            versión.
          </p>
        )}
      </Notice>
    );
  if (merge?.state === "invalid")
    return (
      <Notice icon={<TriangleAlert className="text-warning" />}>
        <p>
          Unida a los cambios que recibió la malla después de enviarla, esta
          propuesta deja una malla inválida: {merge.message}{" "}
          {isAuthor ? "Actualízala" : "Su autor debe actualizarla"} antes de
          aprobarla.
        </p>
      </Notice>
    );
  return (
    <Notice icon={<CircleCheck className="text-success" />}>
      <p>No tiene conflictos con la malla actual.</p>
      <CommunityApproval proposal={proposal} />
    </Notice>
  );
}
