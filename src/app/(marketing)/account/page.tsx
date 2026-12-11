import type { Metadata } from "next";
import { headers } from "next/headers";
import Avatar from "@/components/account/avatar";
import OwnProposals from "@/components/account/own-proposals";
import SignInPrompt from "@/components/account/sign-in-prompt";
import UsernameForm from "@/components/account/username-form";
import { auth } from "@/server/auth";
import { settleListedProposals } from "@/server/community-approval";
import { db } from "@/server/db/client";
import { listOwnProposals } from "@/server/db/queries/proposals";

export const metadata: Metadata = { title: "Mi cuenta · Mi Malla" };

export default async function AccountPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) await settleListedProposals({ authorId: session.user.id });

  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-6 px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold">Mi cuenta</h1>
      {session ? (
        <>
          <div className="flex items-center gap-3">
            <Avatar
              image={session.user.image}
              username={session.user.username ?? ""}
              className="size-12 text-lg"
            />
            <div className="min-w-0">
              <p className="truncate font-semibold">@{session.user.username}</p>
              <p className="text-muted-foreground text-sm">
                Tu correo nunca se muestra a otras personas.
              </p>
            </div>
          </div>
          <UsernameForm username={session.user.username ?? ""} />
          <OwnProposals
            proposals={await listOwnProposals(db, session.user.id)}
          />
        </>
      ) : (
        <SignInPrompt />
      )}
    </main>
  );
}
