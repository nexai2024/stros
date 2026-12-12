import { NextResponse } from "next/server";
import { getCurrentMembership } from "@/lib/auth";
import { loadRoadmapData } from "@/lib/roadmap";

export const dynamic = "force-dynamic";

export async function GET() {
  const membership = await getCurrentMembership();
  if (!membership) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await loadRoadmapData(membership.org.id);
  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
