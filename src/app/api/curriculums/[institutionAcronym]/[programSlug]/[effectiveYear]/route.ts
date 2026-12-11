import { getCurrentRevisionFile, getCurriculumParams } from "@/server/catalog";
import type { CurriculumParams } from "@/server/db/queries/catalog";

export const dynamic = "force-static";

export async function generateStaticParams() {
  return getCurriculumParams();
}

export async function GET(
  _request: Request,
  {
    params,
  }: {
    params: Promise<CurriculumParams>;
  },
) {
  const current = await getCurrentRevisionFile(await params);
  if (current === null) return new Response("Not found", { status: 404 });
  return Response.json({
    revisionId: current.revisionId,
    firstRevisionId: current.firstRevisionId,
    content: JSON.parse(current.file),
  });
}
