import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import dynamicImport from "next/dynamic";
const SelfDevClient = dynamicImport(() => import("@/components/workspaces/self-dev-client").then((m) => m.SelfDevClient));
import type {
  Goal,
  SelfDevCategory,
  SelfDevLog,
  SelfDevTracker,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function SelfDevelopmentPage() {
  const { userId } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const [catRes, goalRes, trackerRes, logRes] = await Promise.all([
    supabase.from("self_dev_categories").select("*").eq("user_id", userId),
    supabase
      .from("goals")
      .select("*")
      .eq("user_id", userId)
      .eq("scope", "self_development")
      .order("created_at", { ascending: false }),
    supabase.from("self_dev_trackers").select("*").eq("user_id", userId),
    supabase.from("self_dev_logs").select("*").eq("user_id", userId),
  ]);

  return (
    <SelfDevClient
      userId={userId}
      initialCategories={(catRes.data || []) as SelfDevCategory[]}
      initialGoals={(goalRes.data || []) as Goal[]}
      initialTrackers={(trackerRes.data || []) as SelfDevTracker[]}
      initialLogs={(logRes.data || []) as SelfDevLog[]}
    />
  );
}
