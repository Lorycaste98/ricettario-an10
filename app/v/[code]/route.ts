/**
 * GET /v/[code] — link corto dei voti degli ospiti: rimanda a `/recensisci/[token]` (vedi lib/short-code.ts).
 */
import { NextResponse, type NextRequest } from "next/server";
import { tokenForCode } from "@/lib/short-code";

export async function GET(request: NextRequest, ctx: RouteContext<"/v/[code]">) {
  const { code } = await ctx.params;
  const token = await tokenForCode(code);
  if (!token) return new NextResponse("Link non valido", { status: 404 });
  return NextResponse.redirect(new URL(`/recensisci/${token}`, request.url), 308);
}
