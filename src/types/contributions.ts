export type NewInstitution = {
  name: string;
  acronym: string;
  country: string;
};

export type InstitutionChoice = { id: string } | NewInstitution;

export type NewProgram = { name: string; department: string };

export type ProgramChoice = { id: string } | NewProgram;

export type ContributionResult =
  | { ok: true; outcome: "published" | "revised"; path: string }
  | { ok: true; outcome: "proposed"; proposalId: string }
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
  effectiveYears: number[];
};

export type ProposalStatus = "open" | "merged" | "closed";

type ContributionRequest = {
  acceptLicense: boolean;
  file: string;
  title: string;
  description: string;
};

export type PublishRequest = ContributionRequest & {
  institution: InstitutionChoice;
  program: ProgramChoice;
};

export type ProposalRequest = ContributionRequest & {
  curriculumId: string;
  baseRevisionId: string;
};
