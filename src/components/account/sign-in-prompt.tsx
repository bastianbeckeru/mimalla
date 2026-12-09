"use client";

import { LogIn } from "lucide-react";
import { signInWithGoogle } from "@/components/account/auth-client";
import { Button } from "@/components/ui/button";

export default function SignInPrompt() {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-muted-foreground">
        Inicia sesión con Google para publicar mallas y proponer cambios. Ver
        mallas, usar el constructor y llevar tu progreso no necesita cuenta.
      </p>
      <Button onClick={signInWithGoogle}>
        <LogIn data-icon="inline-start" />
        Iniciar sesión con Google
      </Button>
    </div>
  );
}
