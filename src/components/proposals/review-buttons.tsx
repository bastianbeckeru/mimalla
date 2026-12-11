"use client";

import { ThumbsDown, ThumbsUp } from "lucide-react";
import { review } from "@/app/(marketing)/proposals/[proposalId]/actions";
import { useProposalAction } from "@/components/proposals/use-proposal-action";
import { Button } from "@/components/ui/button";
import type { Verdict } from "@/types/contributions";

const VERDICTS: { verdict: Verdict; label: string; icon: typeof ThumbsUp }[] = [
  { verdict: "approval", label: "Apruebo", icon: ThumbsUp },
  { verdict: "objection", label: "Objeto", icon: ThumbsDown },
];

export default function ReviewButtons({
  proposalId,
  verdict: given,
}: {
  proposalId: string;
  verdict: Verdict | null;
}) {
  const { run, isPending } = useProposalAction();

  return (
    <div className="flex items-center gap-2">
      {VERDICTS.map(({ verdict, label, icon: Icon }) => (
        <Button
          key={verdict}
          size="sm"
          variant={given === verdict ? "secondary" : "outline"}
          aria-pressed={given === verdict}
          disabled={isPending}
          onClick={() =>
            run(() => review(proposalId, given === verdict ? null : verdict))
          }
        >
          <Icon data-icon="inline-start" />
          {label}
        </Button>
      ))}
    </div>
  );
}
