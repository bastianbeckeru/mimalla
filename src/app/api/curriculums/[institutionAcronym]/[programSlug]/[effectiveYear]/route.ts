import { getCurriculumFile, getCurriculumParams } from "@/server/catalog";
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
  const file = await getCurriculumFile(await params);
  if (file === null) return new Response("Not found", { status: 404 });
  return new Response(file, {
    headers: { "Content-Type": "application/json" },
  });
}
