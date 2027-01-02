import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/auth/get-user-context";
import { VisionBoardWorkspace } from "@/components/vision-board/vision-board-workspace";
import { MANIFESTATION_BUCKET, type LegacyVisionItem, type ManifestationVersion } from "@/lib/vision-board";
import type { VisionBoard, VisionItem } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function VisionBoardPage() {
  const userId = await requireUserId();
  const supabase = await createClient();
  if (!supabase) return null;

  const [boardsResult, itemsResult, versionsResult] = await Promise.all([
    supabase.from("vision_boards").select("*").eq("user_id", userId).order("created_at", { ascending: true }),
    supabase.from("vision_items").select("*").eq("user_id", userId).order("sort_order", { ascending: true }),
    supabase.from("vision_board_versions").select("*").eq("user_id", userId).order("uploaded_at", { ascending: false }),
  ]);

  const legacyBoards = (boardsResult.data || []) as VisionBoard[];
  const legacyItems = ((itemsResult.data || []) as VisionItem[]).map((item): LegacyVisionItem => ({
    id: item.id,
    title: item.title,
    category: item.category,
    inspirational_text: item.inspirational_text,
    image_url: item.image_url,
    created_at: item.created_at,
  }));

  // The additive storage migration is intentionally not included or applied here.
  // A missing versions table keeps the existing planner route usable until approval.
  const storageReady = !versionsResult.error;
  const initialVersions = (versionsResult.data || []) as ManifestationVersion[];

  return (
    <VisionBoardWorkspace
      userId={userId}
      initialVersions={initialVersions}
      storageReady={storageReady}
      legacyItems={legacyItems}
    />
  );
}
