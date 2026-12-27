import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/auth/get-user-context";
import { RoutinesClient } from "@/components/planner/routines-client";
import type { Routine } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function RoutinesPage() {
  const userId = await requireUserId();
  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("routines")
    .select("*")
    .eq("user_id", userId)
    .order("time_slot_start", { ascending: true });

  return <RoutinesClient userId={userId} initialRoutines={(data || []) as Routine[]} />;
}
