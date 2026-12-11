import type { Curriculum } from "@/types/curriculum";
import type { Trajectory } from "@/types/trajectory";
import type { CurrentRevision } from "@/utils/curriculum-file";
import {
  planRevisionUpgrade,
  type RevisionUpgrade,
} from "@/utils/trajectory/revisions";

export type RevisionSource = {
  current: (curriculumPath: string) => Promise<CurrentRevision | null>;
  revision: (revisionId: string) => Promise<Curriculum>;
};

export type NewerRevision = {
  revisionId: string;
  curriculum: Curriculum;
  upgrade: RevisionUpgrade;
};

export type LoadedBase = {
  revisionId: string;
  curriculum: Curriculum;
  newer: NewerRevision | null;
};

export async function loadBaseCurriculum(
  {
    curriculumPath,
    revisionId,
    enrollments,
  }: Pick<Trajectory, "curriculumPath" | "revisionId" | "enrollments">,
  source: RevisionSource,
): Promise<LoadedBase> {
  const current = await source.current(curriculumPath);
  if (!current) {
    if (revisionId === null)
      throw new Error(`The curriculum "${curriculumPath}" is not listed`);
    return {
      revisionId,
      curriculum: await source.revision(revisionId),
      newer: null,
    };
  }

  const baseId = revisionId ?? current.firstRevisionId;
  if (baseId === current.revisionId)
    return { revisionId: baseId, curriculum: current.curriculum, newer: null };

  const base = await source.revision(baseId);
  const upgrade = planRevisionUpgrade(base, current.curriculum, enrollments);
  if (upgrade.kind === "AUTOMATIC")
    return {
      revisionId: current.revisionId,
      curriculum: current.curriculum,
      newer: null,
    };
  return {
    revisionId: baseId,
    curriculum: base,
    newer: {
      revisionId: current.revisionId,
      curriculum: current.curriculum,
      upgrade,
    },
  };
}
