import { type NextRequest, NextResponse } from "next/server";
import { PROGRAM_PARAM } from "@/utils/routes";

const LEGACY_PROGRAM_PARAM = "programa";

export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const program = url.searchParams.get(LEGACY_PROGRAM_PARAM);
  if (program === null) return NextResponse.next();
  url.searchParams.delete(LEGACY_PROGRAM_PARAM);
  url.searchParams.set(PROGRAM_PARAM, program);
  return NextResponse.redirect(url, 308);
}

export const config = {
  matcher: [
    {
      source: "/dashboard",
      has: [{ type: "query", key: "programa" }],
    },
  ],
};
