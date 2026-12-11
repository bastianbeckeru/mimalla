import { getRevisionFile } from "@/server/catalog";

export const dynamic = "force-static";
export const revalidate = false;

export async function generateStaticParams() {
  return [];
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ revisionId: string }> },
) {
  const file = await getRevisionFile((await params).revisionId);
  if (file === null) return new Response("Not found", { status: 404 });
  return new Response(file, {
    headers: { "Content-Type": "application/json" },
  });
}
