import { unstable_cache } from "next/cache";
import { db } from "@/server/db/client";
import type {
  CurriculumParams,
  ProgramParams,
} from "@/server/db/queries/catalog";
import * as catalog from "@/server/db/queries/catalog";

export const CATALOG_TAG = "catalog";

const options = { tags: [CATALOG_TAG] };

export const getCatalog = unstable_cache(
  () => catalog.getCatalog(db),
  ["catalog"],
  options,
);

export const getProgramParams = unstable_cache(
  () => catalog.getProgramParams(db),
  ["program-params"],
  options,
);

export const getCurriculumParams = unstable_cache(
  () => catalog.getCurriculumParams(db),
  ["curriculum-params"],
  options,
);

const cachedProgram = unstable_cache(
  (params: ProgramParams) => catalog.getProgram(db, params),
  ["program"],
  options,
);

const cachedCurriculumFile = unstable_cache(
  (params: CurriculumParams) => catalog.getCurriculumFile(db, params),
  ["curriculum-file"],
  options,
);

const cachedCurriculum = unstable_cache(
  (params: CurriculumParams) => catalog.getCurriculum(db, params),
  ["curriculum"],
  options,
);

async function isPublishedProgram({
  institutionAcronym,
  programSlug,
}: ProgramParams) {
  return (await getProgramParams()).some(
    (params) =>
      params.institutionAcronym === institutionAcronym &&
      params.programSlug === programSlug,
  );
}

async function isPublishedCurriculum(given: CurriculumParams) {
  return (await getCurriculumParams()).some(
    (params) =>
      params.institutionAcronym === given.institutionAcronym &&
      params.programSlug === given.programSlug &&
      params.effectiveYear === given.effectiveYear,
  );
}

export async function getProgram(params: ProgramParams) {
  return (await isPublishedProgram(params)) ? cachedProgram(params) : null;
}

export async function getCurriculumFile(params: CurriculumParams) {
  return (await isPublishedCurriculum(params))
    ? cachedCurriculumFile(params)
    : null;
}

export async function getCurriculum(params: CurriculumParams) {
  return (await isPublishedCurriculum(params))
    ? cachedCurriculum(params)
    : null;
}
