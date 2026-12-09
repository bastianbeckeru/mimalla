import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { exportFile } from "@/curriculum/export";
import { importFile } from "@/curriculum/import";
import type { Database } from "@/server/db/database";
import { curriculum, revision } from "@/server/db/schema";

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
  const contentHash = createHash("sha256").update(content).digest("hex");

  return db.transaction(async (tx) => {
    const existing = await tx.query.curriculum.findFirst({
      where: { programId, effectiveYear },
      with: { currentRevision: { columns: { id: true, contentHash: true } } },
    });
    const curriculumId =
      existing?.id ??
      (await tx
        .insert(curriculum)
        .values({ programId, effectiveYear })
        .returning({ id: curriculum.id })
        .then(([row]) => row?.id));
    if (!curriculumId) throw new Error("The curriculum was not saved");

    const current = existing?.currentRevision;
    if (current?.contentHash === contentHash)
      return { ok: true, created: false, curriculumId, revisionId: current.id };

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
    if (!inserted) throw new Error("The revision was not saved");

    await tx
      .update(curriculum)
      .set({
        currentRevisionId: inserted.id,
        ...(verified && { verifiedRevisionId: inserted.id }),
      })
      .where(eq(curriculum.id, curriculumId));
    return { ok: true, created: true, curriculumId, revisionId: inserted.id };
  });
}
