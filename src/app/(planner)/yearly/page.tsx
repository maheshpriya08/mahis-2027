import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { YearlyClient } from "@/components/planner/yearly-client";
import type { CalendarEvent, Goal, YearArchive } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function YearlyPlanningPage() {
  const { userId } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const [goalsRes, eventsRes, archiveRes] = await Promise.all([
    supabase.from("goals").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("calendar_events").select("*").eq("user_id", userId).order("event_date", { ascending: true }),
    supabase.from("year_archives").select("*").eq("user_id", userId).eq("year", 2027).maybeSingle(),
  ]);

  return (
    <YearlyClient
      userId={userId}
      initialGoals={(goalsRes.data || []) as Goal[]}
      initialEvents={(eventsRes.data || []) as CalendarEvent[]}
      initialArchive={(archiveRes.data as YearArchive | null) || null}
    />
  );
}
