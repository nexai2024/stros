import { NextResponse } from "next/server";
import { getCurrentMembership } from "@/lib/auth";
import { loadRoadmapData } from "@/lib/roadmap";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const membership = await getCurrentMembership();
    if (!membership) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await loadRoadmapData(membership.org.id);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    logger.error("api/roadmap", "Failed to load roadmap data", { err });
    return NextResponse.json(
      { error: "Unable to load roadmap data" },
      { status: 500 }
    );
  }
}
