/**
 * GET /o/[code] — link corto del menù per gli ospiti: rimanda a `/ospiti/[token]` (vedi lib/short-code.ts).
 */
import { NextResponse, type NextRequest } from "next/server";
import { tokenForCode } from "@/lib/short-code";

export async function GET(request: NextRequest, ctx: RouteContext<"/o/[code]">) {
  const { code } = await ctx.params;
  const token = await tokenForCode(code);
  if (!token) return new NextResponse("Link non valido", { status: 404 });
  return NextResponse.redirect(new URL(`/ospiti/${token}`, request.url), 308);
}
