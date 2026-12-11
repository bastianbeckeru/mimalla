import { z } from "zod";
import { COUNTRY_CODES } from "@/utils/countries";

export const MAX_FILE_LENGTH = 500_000;

export const FILE_TOO_LARGE = "El archivo es demasiado grande.";

const TITLE_TOO_LONG = "El título puede tener hasta 120 caracteres.";

const contributionSchema = z.object({
  acceptLicense: z.boolean(),
  file: z.string().max(MAX_FILE_LENGTH, FILE_TOO_LARGE),
  title: z.string().trim().max(120, TITLE_TOO_LONG),
  description: z
    .string()
    .trim()
    .max(5000, "La descripción puede tener hasta 5000 caracteres."),
});

const idSchema = z.strictObject({ id: z.string().min(1).max(64) });

export const newInstitutionSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1, "Escribe el nombre de la institución.")
    .max(200),
  acronym: z.string().trim().max(30),
  country: z.enum(COUNTRY_CODES, "Elige el país de la institución."),
});

export const newProgramSchema = z.strictObject({
  name: z.string().trim().min(1, "Escribe el nombre del programa.").max(200),
  department: z.string().trim().max(200),
});

export const publishSchema = contributionSchema.extend({
  institution: z.union([idSchema, newInstitutionSchema]),
  program: z.union([idSchema, newProgramSchema]),
});

export const proposalSchema = contributionSchema.extend({
  curriculumId: z.string().min(1).max(64),
  baseRevisionId: z.string().min(1).max(64),
});

export const proposalUpdateSchema = contributionSchema.extend({
  proposalId: z.string().min(1).max(64),
  baseRevisionId: z.string().min(1).max(64),
});
