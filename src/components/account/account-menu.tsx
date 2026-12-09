"use client";

import { LogIn, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient, signInWithGoogle } from "@/components/account/auth-client";
import Avatar from "@/components/account/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function AccountMenu() {
  const router = useRouter();
  const { data, isPending } = authClient.useSession();

  if (isPending)
    return <span aria-hidden className="bg-muted size-8 rounded-full" />;

  if (!data)
    return (
      <Button variant="outline" onClick={signInWithGoogle}>
        <LogIn data-icon="inline-start" />
        Iniciar sesión
      </Button>
    );

  const { username, image } = data.user;

  async function signOut() {
    await authClient.signOut();
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Tu cuenta"
        className="focus-visible:ring-ring/50 rounded-full outline-none focus-visible:ring-3"
      >
        <Avatar image={image} username={username ?? ""} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="truncate">
            @{username}
          </DropdownMenuLabel>
          <DropdownMenuItem render={<Link href="/account" />}>
            <UserRound />
            Mi cuenta
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={signOut}>
          <LogOut />
          Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
