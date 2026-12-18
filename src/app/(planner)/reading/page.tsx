import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { ReadingClient } from "@/components/workspaces/reading-client";
import type { ReadingGoal, ReadingItem } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ReadingPage() {
  const { userId } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const [itemsRes, goalRes] = await Promise.all([
    supabase
      .from("reading_items")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("reading_goals")
      .select("*")
      .eq("user_id", userId)
      .eq("year", 2027)
      .maybeSingle(),
  ]);

  return (
    <ReadingClient
      userId={userId}
      initialItems={(itemsRes.data || []) as ReadingItem[]}
      initialGoal={(goalRes.data as ReadingGoal | null) || null}
    />
  );
}
