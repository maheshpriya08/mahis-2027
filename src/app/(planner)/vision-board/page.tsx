import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { VisionBoardClient } from "@/components/workspaces/vision-board-client";
import type { DriveFileLink, VisionBoard, VisionItem } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function VisionBoardPage() {
  const { userId } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const [boardsRes, itemsRes, linksRes] = await Promise.all([
    supabase.from("vision_boards").select("*").eq("user_id", userId).order("created_at", { ascending: true }),
    supabase.from("vision_items").select("*").eq("user_id", userId).order("sort_order", { ascending: true }),
    supabase
      .from("drive_file_links")
      .select("*")
      .eq("user_id", userId)
      .eq("entity_type", "vision_item"),
  ]);

  return (
    <VisionBoardClient
      userId={userId}
      initialBoards={(boardsRes.data || []) as VisionBoard[]}
      initialItems={(itemsRes.data || []) as VisionItem[]}
      initialDriveLinks={(linksRes.data || []) as DriveFileLink[]}
    />
  );
}
