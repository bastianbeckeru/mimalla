import type { z } from "zod";
import type {
  PROPOSAL_STATUSES,
  REVIEW_VERDICTS,
} from "@/server/db/schema/collaboration";
import type {
  newInstitutionSchema,
  newProgramSchema,
  proposalSchema,
  proposalUpdateSchema,
  publishSchema,
} from "@/utils/contribution-requests";

export type NewInstitution = z.infer<typeof newInstitutionSchema>;

export type NewProgram = z.infer<typeof newProgramSchema>;

export type PublishRequest = z.infer<typeof publishSchema>;

export type ProposalRequest = z.infer<typeof proposalSchema>;

export type ProposalUpdateRequest = z.infer<typeof proposalUpdateSchema>;

export type InstitutionChoice = PublishRequest["institution"];

export type ProgramChoice = PublishRequest["program"];

export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

export type ContributionResult =
  | { ok: true; outcome: "published" | "revised"; path: string }
  | { ok: true; outcome: "proposed" | "updated"; proposalId: string }
  | { ok: false; reason: string };

export type InstitutionOption = {
  id: string;
  name: string;
  acronym: string;
  country: string;
};

export type ProgramOption = {
  id: string;
  name: string;
  department: string | null;
  curriculums: { id: string; effectiveYear: number }[];
};

export type ContributionTarget = {
  revisionId: string;
  file: string;
  isMaintainer: boolean;
};

export type Verdict = (typeof REVIEW_VERDICTS)[number];

export type ActionResult = { ok: true } | { ok: false; reason: string };
