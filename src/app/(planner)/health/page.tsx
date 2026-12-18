import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { HealthClient } from "@/components/workspaces/health-client";
import type { HealthLog } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function HealthPage() {
  const { userId } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("health_logs")
    .select("*")
    .eq("user_id", userId)
    .order("log_date", { ascending: true });

  return <HealthClient userId={userId} initialLogs={(data || []) as HealthLog[]} />;
}
