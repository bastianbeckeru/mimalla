import { getProgramOptions } from "@/server/catalog";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ institutionId: string }> },
) {
  const { institutionId } = await params;
  return Response.json(await getProgramOptions(institutionId));
}
