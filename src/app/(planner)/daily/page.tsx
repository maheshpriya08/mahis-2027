import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { getTodayIST } from "@/lib/datetime";
import { DailyClient } from "@/components/planner/daily-client";
import type { CalendarEvent, Habit, HabitLog, Routine, Task } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function DailyPlanningPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { userId } = await requireUserPlannerContext();
  const params = await searchParams;
  const initialDate = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : getTodayIST();

  const supabase = await createClient();
  if (!supabase) return null;

  const [tasksRes, routinesRes, habitsRes, habitLogsRes, eventsRes] = await Promise.all([
    supabase.from("tasks").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("routines").select("*").eq("user_id", userId).order("time_slot_start", { ascending: true }),
    supabase
      .from("habits")
      .select("*")
      .eq("user_id", userId)
      .eq("is_archived", false)
      .order("created_at", { ascending: true }),
    supabase.from("habit_logs").select("*").eq("user_id", userId),
    supabase.from("calendar_events").select("*").eq("user_id", userId).order("start_at", { ascending: true }),
  ]);

  return (
    <DailyClient
      userId={userId}
      initialDate={initialDate}
      initialTasks={(tasksRes.data || []) as Task[]}
      initialRoutines={(routinesRes.data || []) as Routine[]}
      initialHabits={(habitsRes.data || []) as Habit[]}
      initialHabitLogs={(habitLogsRes.data || []) as HabitLog[]}
      initialEvents={(eventsRes.data || []) as CalendarEvent[]}
    />
  );
}
