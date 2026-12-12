import { requireManager } from "@/lib/auth";
import { loadRoadmapData } from "@/lib/roadmap";
import { RoadmapKanban } from "@/components/roadmap-kanban";

export const dynamic = "force-dynamic";

export default async function RoadmapPage() {
  const { org } = await requireManager();
  const data = await loadRoadmapData(org.id);

  return (
    <RoadmapKanban
      initialItems={data.items}
      initialMetrics={data.metrics}
      initialUpdatedAt={data.updatedAt}
    />
  );
}
