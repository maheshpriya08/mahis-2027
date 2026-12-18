import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { PersonalClient } from "@/components/workspaces/personal-client";
import type { Task } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function PersonalPage() {
  const { userId, workspaces } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const personalWs = workspaces.find((w) => w.module_type === "personal") || null;

  const { data } = await supabase
    .from("tasks")
    .select("*")
    .eq("user_id", userId)
    .eq("context", "personal")
    .order("created_at", { ascending: false });

  return (
    <PersonalClient
      userId={userId}
      workspace={personalWs}
      initialTasks={(data || []) as Task[]}
    />
  );
}
