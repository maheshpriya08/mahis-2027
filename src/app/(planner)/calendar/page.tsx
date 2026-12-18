import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { CalendarClient } from "@/components/calendar/calendar-client";
import type { CalendarEvent, Task } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const { userId } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const [eventsRes, tasksRes] = await Promise.all([
    supabase
      .from("calendar_events")
      .select("*")
      .eq("user_id", userId)
      .order("event_date", { ascending: true }),
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", userId)
      .order("scheduled_date", { ascending: true }),
  ]);

  return (
    <CalendarClient
      userId={userId}
      initialEvents={(eventsRes.data || []) as CalendarEvent[]}
      initialTasks={(tasksRes.data || []) as Task[]}
    />
  );
}
