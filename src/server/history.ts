import { unstable_cache } from "next/cache";
import { CATALOG_TAG } from "@/server/catalog";
import { db } from "@/server/db/client";
import { isEntityId } from "@/server/db/columns";
import * as history from "@/server/db/queries/history";

const options = { tags: [CATALOG_TAG] };

const cachedSummary = unstable_cache(
  (curriculumId: string) => history.findCurriculumSummary(db, curriculumId),
  ["curriculum-summary"],
  options,
);

const cachedRevisions = unstable_cache(
  (curriculumId: string) => history.listRevisions(db, curriculumId),
  ["curriculum-revisions"],
  options,
);

export async function getCurriculumSummary(curriculumId: string) {
  return isEntityId("curriculum", curriculumId)
    ? cachedSummary(curriculumId)
    : null;
}

export async function getRevisions(curriculumId: string) {
  return isEntityId("curriculum", curriculumId)
    ? cachedRevisions(curriculumId)
    : [];
}
