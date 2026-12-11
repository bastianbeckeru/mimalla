"use client";

import { Loader2, Send } from "lucide-react";
import { useState } from "react";
import { authClient } from "@/components/account/auth-client";
import SignInPrompt from "@/components/account/sign-in-prompt";
import ProposalForm from "@/components/builder/proposal-form";
import PublishForm from "@/components/builder/publish-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { isExportable } from "@/curriculum/export";
import type { SavedCurriculum } from "@/stores/builder";

function ContributionBody({ saved }: { saved: SavedCurriculum }) {
  const { data: session, isPending } = authClient.useSession();
  if (isPending)
    return (
      <Loader2 className="text-muted-foreground m-auto size-6 animate-spin" />
    );
  if (!session) return <SignInPrompt />;
  const needsLicense = !session.user.contentLicenseAcceptedAt;
  return saved.source ? (
    <ProposalForm
      draft={saved.draft}
      source={saved.source}
      needsLicense={needsLicense}
    />
  ) : (
    <PublishForm draft={saved.draft} needsLicense={needsLicense} />
  );
}

export default function ContributeButton({
  saved,
}: {
  saved: SavedCurriculum;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="outline" disabled={!isExportable(saved.draft)} />
        }
      >
        <Send />
        {saved.source?.proposalId
          ? "Actualizar propuesta"
          : saved.source
            ? "Proponer cambios"
            : "Publicar"}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {saved.source?.proposalId
              ? "Actualizar propuesta"
              : saved.source
                ? "Proponer cambios"
                : "Publicar en el catálogo"}
          </DialogTitle>
          <DialogDescription>
            {saved.source
              ? `Revisa tus cambios a ${saved.source.path} antes de enviarlos.`
              : "Tu malla queda pública en el catálogo como malla de la comunidad, y tú quedas como su mantenedor."}
          </DialogDescription>
        </DialogHeader>
        {open && <ContributionBody saved={saved} />}
      </DialogContent>
    </Dialog>
  );
}
