import { unstable_cache } from "next/cache";
import { db } from "@/server/db/client";
import { isEntityId } from "@/server/db/columns";
import type {
  CurriculumParams,
  ProgramParams,
} from "@/server/db/queries/catalog";
import * as catalog from "@/server/db/queries/catalog";
import {
  listInstitutionOptions,
  listProgramOptions,
} from "@/server/db/queries/institutions";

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

const cachedCurrentRevisionFile = unstable_cache(
  (params: CurriculumParams) => catalog.getCurrentRevisionFile(db, params),
  ["current-revision-file"],
  options,
);

const cachedRevisionFile = unstable_cache(
  (revisionId: string) => catalog.getRevisionFile(db, revisionId),
  ["revision-file"],
  { revalidate: false },
);

const cachedCurriculum = unstable_cache(
  (params: CurriculumParams) => catalog.getCurriculum(db, params),
  ["curriculum"],
  options,
);

export const getInstitutionOptions = unstable_cache(
  () => listInstitutionOptions(db),
  ["institution-options"],
  options,
);

const cachedProgramOptions = unstable_cache(
  (institutionId: string) => listProgramOptions(db, institutionId),
  ["program-options"],
  options,
);

const cachedCurrentRevision = unstable_cache(
  (curriculumId: string) => catalog.findCurrentRevision(db, curriculumId),
  ["current-revision"],
  options,
);

const cachedCurriculumId = unstable_cache(
  (params: CurriculumParams) => catalog.findCurriculumId(db, params),
  ["curriculum-id"],
  options,
);

function isListed<Params extends ProgramParams>(
  published: Params[],
  given: Params,
) {
  return published.some((params) =>
    Object.keys(params).every(
      (key) => params[key as keyof Params] === given[key as keyof Params],
    ),
  );
}

export async function getProgram(params: ProgramParams) {
  return isListed(await getProgramParams(), params)
    ? cachedProgram(params)
    : null;
}

export async function getCurrentRevisionFile(params: CurriculumParams) {
  return isListed(await getCurriculumParams(), params)
    ? cachedCurrentRevisionFile(params)
    : null;
}

export async function getRevisionFile(revisionId: string) {
  return isEntityId("revision", revisionId)
    ? cachedRevisionFile(revisionId)
    : null;
}

export async function getCurriculum(params: CurriculumParams) {
  return isListed(await getCurriculumParams(), params)
    ? cachedCurriculum(params)
    : null;
}

export async function getCurriculumId(params: CurriculumParams) {
  return isListed(await getCurriculumParams(), params)
    ? cachedCurriculumId(params)
    : null;
}

export async function getProgramOptions(institutionId: string) {
  return isEntityId("institution", institutionId)
    ? cachedProgramOptions(institutionId)
    : null;
}

export async function getCurrentRevision(curriculumId: string) {
  return isEntityId("curriculum", curriculumId)
    ? cachedCurrentRevision(curriculumId)
    : null;
}
