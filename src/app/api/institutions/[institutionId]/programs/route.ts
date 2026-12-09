import { getProgramOptions } from "@/server/catalog";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ institutionId: string }> },
) {
  const { institutionId } = await params;
  const options = await getProgramOptions(institutionId);
  if (!options) return new Response(null, { status: 404 });
  return Response.json(options);
}
