import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { exportFile } from "@/curriculum/export";
import { importFile } from "@/curriculum/import";
import type { Database } from "@/server/db/database";
import { curriculum, revision } from "@/server/db/schema";

export function hashContent(content: string) {
  return createHash("sha256").update(content).digest("hex");
}

type ImportCurriculumInput = {
  programId: string;
  file: string;
  authorId: string;
  message: string;
  verified: boolean;
};

type ImportCurriculumResult =
  | { ok: true; created: boolean; curriculumId: string; revisionId: string }
  | { ok: false; reason: string };

export async function importCurriculum(
  db: Database,
  { programId, file, authorId, message, verified }: ImportCurriculumInput,
): Promise<ImportCurriculumResult> {
  const imported = importFile(file);
  if (!imported.ok) return { ok: false, reason: imported.reason };
  const { effectiveYear } = imported.draft.curriculum;
  if (effectiveYear === null)
    return { ok: false, reason: "The file has no effective year." };
  const content = exportFile(imported.draft);
  const contentHash = hashContent(content);

  return db.transaction(async (tx) => {
    await tx
      .insert(curriculum)
      .values({ programId, effectiveYear })
      .onConflictDoNothing();
    const [locked] = await tx
      .select({
        id: curriculum.id,
        currentRevisionId: curriculum.currentRevisionId,
      })
      .from(curriculum)
      .where(
        and(
          eq(curriculum.programId, programId),
          eq(curriculum.effectiveYear, effectiveYear),
        ),
      )
      .for("update");
    if (!locked) throw new Error("The curriculum was not saved");
    const curriculumId = locked.id;

    const current = locked.currentRevisionId
      ? await tx.query.revision.findFirst({
          columns: { id: true, contentHash: true },
          where: { id: locked.currentRevisionId },
        })
      : undefined;

    let revisionId = current?.id;
    const created = current?.contentHash !== contentHash;
    if (created) {
      const [inserted] = await tx
        .insert(revision)
        .values({
          curriculumId,
          parentRevisionId: current?.id ?? null,
          content: JSON.parse(content),
          contentHash,
          authorId,
          message,
        })
        .returning({ id: revision.id });
      revisionId = inserted?.id;
    }
    if (!revisionId) throw new Error("The revision was not saved");

    await tx
      .update(curriculum)
      .set({
        currentRevisionId: revisionId,
        ...(verified && { verifiedRevisionId: revisionId }),
      })
      .where(eq(curriculum.id, curriculumId));
    return { ok: true, created, curriculumId, revisionId };
  });
}
