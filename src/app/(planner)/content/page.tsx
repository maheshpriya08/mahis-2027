import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import dynamicImport from "next/dynamic";
const ContentClient = dynamicImport(() => import("@/components/workspaces/content-client").then((m) => m.ContentClient));
import type { ContentAnalytics, ContentChannel, ContentItem } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ContentPage() {
  const { userId } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const [channelsRes, itemsRes, analyticsRes] = await Promise.all([
    supabase.from("content_channels").select("*").eq("user_id", userId).order("created_at", { ascending: true }),
    supabase.from("content_items").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("content_analytics").select("*").eq("user_id", userId).order("recorded_date", { ascending: true }),
  ]);

  return (
    <ContentClient
      userId={userId}
      initialChannels={(channelsRes.data || []) as ContentChannel[]}
      initialItems={(itemsRes.data || []) as ContentItem[]}
      initialAnalytics={(analyticsRes.data || []) as ContentAnalytics[]}
    />
  );
}
