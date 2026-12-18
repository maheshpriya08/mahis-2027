import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { getCurrentYearMonthIST, getTodayIST } from "@/lib/datetime";
import { MyDayDashboard } from "@/components/dashboard/my-day-dashboard";
import type {
  CalendarEvent,
  Countdown,
  DashboardWidget,
  Goal,
  Habit,
  HabitLog,
  MonthlyReview,
  Quote,
  Task,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function MyDayPage() {
  const { userId, profile } = await requireUserPlannerContext();
  const supabase = await createClient();
  const todayIST = getTodayIST();
  const currentMonth = getCurrentYearMonthIST();

  if (!supabase) return null;

  const [
    widgetsRes,
    quotesRes,
    tasksRes,
    eventsRes,
    habitsRes,
    habitLogsRes,
    goalsRes,
    countdownsRes,
    reviewRes,
  ] = await Promise.all([
    supabase
      .from("dashboard_widgets")
      .select("*")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true }),
    supabase.from("quotes").select("*").eq("user_id", userId),
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", userId)
      .or(`scheduled_date.eq.${todayIST},due_date.eq.${todayIST}`)
      .order("created_at", { ascending: false }),
    supabase
      .from("calendar_events")
      .select("*")
      .eq("user_id", userId)
      .gte("event_date", todayIST)
      .order("event_date", { ascending: true })
      .limit(30),
    supabase
      .from("habits")
      .select("*")
      .eq("user_id", userId)
      .eq("is_archived", false)
      .order("created_at", { ascending: true }),
    supabase
      .from("habit_logs")
      .select("*")
      .eq("user_id", userId)
      .eq("log_date", todayIST),
    supabase
      .from("goals")
      .select("*")
      .eq("user_id", userId)
      .eq("status", "active")
      .order("created_at", { ascending: false }),
    supabase
      .from("countdowns")
      .select("*")
      .eq("user_id", userId)
      .order("target_date", { ascending: true }),
    supabase
      .from("monthly_reviews")
      .select("*")
      .eq("user_id", userId)
      .eq("year_month", currentMonth)
      .maybeSingle(),
  ]);

  return (
    <MyDayDashboard
      profile={profile}
      initialWidgets={(widgetsRes.data || []) as DashboardWidget[]}
      initialQuotes={(quotesRes.data || []) as Quote[]}
      initialTasks={(tasksRes.data || []) as Task[]}
      initialEvents={(eventsRes.data || []) as CalendarEvent[]}
      initialHabits={(habitsRes.data || []) as Habit[]}
      initialHabitLogs={(habitLogsRes.data || []) as HabitLog[]}
      initialGoals={(goalsRes.data || []) as Goal[]}
      initialCountdowns={(countdownsRes.data || []) as Countdown[]}
      initialReview={(reviewRes.data as MonthlyReview | null) || null}
    />
  );
}
