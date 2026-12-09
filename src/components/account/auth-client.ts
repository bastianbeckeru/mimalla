import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { toast } from "@/components/ui/toast";
import type { auth } from "@/server/auth";

export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<typeof auth>()],
});

export async function signInWithGoogle() {
  const { error } = await authClient.signIn.social({
    provider: "google",
    callbackURL: window.location.pathname,
  });
  if (error)
    toast.add({
      title: "No pudimos iniciar sesión",
      description: "Inténtalo de nuevo en unos minutos.",
    });
}
