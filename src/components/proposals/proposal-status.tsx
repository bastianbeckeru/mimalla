import { Badge } from "@/components/ui/badge";
import type { ProposalStatus as Status } from "@/types/contributions";

const STATUS_LABELS: Record<Status, string> = {
  open: "Abierta",
  merged: "Aprobada",
  closed: "Cerrada",
};

export default function ProposalStatus({ status }: { status: Status }) {
  return (
    <Badge variant={status === "open" ? "secondary" : "outline"}>
      {STATUS_LABELS[status]}
    </Badge>
  );
}
