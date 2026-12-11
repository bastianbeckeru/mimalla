import { ThumbsDown, ThumbsUp } from "lucide-react";
import Avatar from "@/components/account/avatar";
import ReviewButtons from "@/components/proposals/review-buttons";
import type { Verdict } from "@/types/contributions";

type Review = {
  verdict: Verdict;
  counts: boolean;
  reviewer: { id: string; username: string; image: string | null };
};

export default function ProposalReviews({
  proposalId,
  reviews,
  verdict,
  canReview,
}: {
  proposalId: string;
  reviews: Review[];
  verdict: Verdict | null;
  canReview: boolean;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Aprobaciones y objeciones</h2>
      {canReview && <ReviewButtons proposalId={proposalId} verdict={verdict} />}
      {reviews.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Nadie la ha aprobado ni objetado todavía.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {reviews.map(({ verdict: given, counts, reviewer }) => (
            <li key={reviewer.id} className="flex items-center gap-2 text-sm">
              <Avatar
                image={reviewer.image}
                username={reviewer.username}
                className="size-6 text-xs"
              />
              <span className="min-w-0 flex-1 truncate">
                @{reviewer.username}
              </span>
              {given === "approval" ? (
                <span className="text-success flex items-center gap-1">
                  <ThumbsUp className="size-3.5" />
                  Aprueba
                </span>
              ) : (
                <span className="text-destructive flex items-center gap-1">
                  <ThumbsDown className="size-3.5" />
                  Objeta
                </span>
              )}
              {given === "approval" && !counts && (
                <span
                  className="text-muted-foreground text-xs"
                  title="Solo cuentan para la aprobación de la comunidad las cuentas con 7 días o con una propuesta aprobada."
                >
                  (no cuenta)
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
