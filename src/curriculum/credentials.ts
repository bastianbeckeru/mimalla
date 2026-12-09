import type { CredentialType } from "@/types/curriculum";

export const CREDENTIAL_LABELS: Record<CredentialType, string> = {
  professional: "Título profesional",
  academic: "Grado académico",
  technical: "Título técnico",
  certificate: "Certificado",
  mention: "Mención",
};

export const NO_CREDENTIAL_LABEL = "Sin credencial";
