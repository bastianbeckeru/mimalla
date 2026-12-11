"use client";

import { useState } from "react";
import { comment } from "@/app/(marketing)/proposals/[proposalId]/actions";
import { useProposalAction } from "@/components/proposals/use-proposal-action";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export default function CommentForm({ proposalId }: { proposalId: string }) {
  const [body, setBody] = useState("");
  const { run, isPending } = useProposalAction();

  return (
    <form
      className="flex flex-col items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        run(
          () => comment(proposalId, body),
          () => setBody(""),
        );
      }}
    >
      <Textarea
        aria-label="Comentario"
        placeholder="Escribe un comentario sobre esta propuesta."
        maxLength={2000}
        value={body}
        onChange={(event) => setBody(event.target.value)}
      />
      <Button type="submit" disabled={body.trim() === "" || isPending}>
        {isPending ? "Enviando…" : "Comentar"}
      </Button>
    </form>
  );
}
