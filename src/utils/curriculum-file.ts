import { importFile } from "@/curriculum/import";
import type { Curriculum } from "@/types/curriculum";

export type CurrentRevision = {
  revisionId: string;
  firstRevisionId: string;
  curriculum: Curriculum;
};

async function fetchFile(url: string) {
  const response = await fetch(url);
  if (!response.ok)
    throw new Error(`Failed to load "${url}": ${response.status}`);
  return response;
}

function readCurriculum(file: string, source: string) {
  const result = importFile(file);
  if (!result.ok)
    throw new Error(`Invalid curriculum "${source}": ${result.reason}`);
  return result.draft.curriculum;
}

export async function fetchCurrentRevision(
  curriculumPath: string,
): Promise<CurrentRevision> {
  const response = await fetchFile(`/api/curriculums/${curriculumPath}`);
  const { revisionId, firstRevisionId, content } = await response.json();
  return {
    revisionId,
    firstRevisionId,
    curriculum: readCurriculum(JSON.stringify(content), curriculumPath),
  };
}

export async function fetchRevision(revisionId: string) {
  const response = await fetchFile(`/api/revisions/${revisionId}`);
  return readCurriculum(await response.text(), revisionId);
}
