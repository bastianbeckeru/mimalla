import { unstable_cache } from "next/cache";
import { db } from "@/server/db/client";
import * as catalog from "@/server/db/queries/catalog";

export const CATALOG_TAG = "catalog";

const options = { tags: [CATALOG_TAG] };

type ProgramParams = Parameters<typeof catalog.getProgram>[1];
type CurriculumParams = Parameters<typeof catalog.getCurriculum>[1];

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

export const getProgram = unstable_cache(
  (params: ProgramParams) => catalog.getProgram(db, params),
  ["program"],
  options,
);

export const getCurriculumFile = unstable_cache(
  (params: CurriculumParams) => catalog.getCurriculumFile(db, params),
  ["curriculum-file"],
  options,
);

export const getCurriculum = unstable_cache(
  (params: CurriculumParams) => catalog.getCurriculum(db, params),
  ["curriculum"],
  options,
);
