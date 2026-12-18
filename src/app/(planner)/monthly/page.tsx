import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { MonthlyClient } from "@/components/planner/monthly-client";
import type {
  CalendarEvent,
  Goal,
  Habit,
  HabitLog,
  MonthlyReview,
  Task,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function MonthlyPlanningPage() {
  const { userId } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const [goalsRes, tasksRes, habitsRes, habitLogsRes, eventsRes, reviewsRes] =
    await Promise.all([
      supabase.from("goals").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
      supabase.from("tasks").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
      supabase
        .from("habits")
        .select("*")
        .eq("user_id", userId)
        .eq("is_archived", false),
      supabase.from("habit_logs").select("*").eq("user_id", userId),
      supabase.from("calendar_events").select("*").eq("user_id", userId).order("event_date", { ascending: true }),
      supabase.from("monthly_reviews").select("*").eq("user_id", userId),
    ]);

  return (
    <MonthlyClient
      userId={userId}
      initialGoals={(goalsRes.data || []) as Goal[]}
      initialTasks={(tasksRes.data || []) as Task[]}
      initialHabits={(habitsRes.data || []) as Habit[]}
      initialHabitLogs={(habitLogsRes.data || []) as HabitLog[]}
      initialEvents={(eventsRes.data || []) as CalendarEvent[]}
      initialReviews={(reviewsRes.data || []) as MonthlyReview[]}
    />
  );
}
