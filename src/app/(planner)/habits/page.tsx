import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { HabitsClient } from "@/components/planner/habits-client";
import type { Habit, HabitLog } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function HabitsPage() {
  const { userId } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const [habitsRes, logsRes] = await Promise.all([
    supabase
      .from("habits")
      .select("*")
      .eq("user_id", userId)
      .eq("is_archived", false)
      .order("created_at", { ascending: true }),
    supabase.from("habit_logs").select("*").eq("user_id", userId),
  ]);

  return (
    <HabitsClient
      userId={userId}
      initialHabits={(habitsRes.data || []) as Habit[]}
      initialLogs={(logsRes.data || []) as HabitLog[]}
    />
  );
}
