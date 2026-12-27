import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/auth/get-user-context";
import { PhdClient } from "@/components/workspaces/phd-client";
import type { Task } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function PhdPage() {
  const userId = await requireUserId();
  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("tasks")
    .select("*")
    .eq("user_id", userId)
    .eq("context", "phd")
    .order("due_date", { ascending: true });

  return <PhdClient userId={userId} initialTasks={(data || []) as Task[]} />;
}
