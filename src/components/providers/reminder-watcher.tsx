"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { usePwa } from "@/components/providers/pwa-provider";
import { formatISTTime } from "@/lib/datetime";

export function ReminderWatcher({ userId }: { userId: string }) {
  const { notify } = useToast();
  const { sendBrowserNotification } = usePwa();

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    const checkReminders = async () => {
      const now = Date.now();

      // 1. Check calendar events with reminder_minutes not yet triggered
      const { data: events } = await supabase
        .from("calendar_events")
        .select("id,title,start_at,reminder_minutes,reminder_triggered_at")
        .eq("user_id", userId)
        .is("reminder_triggered_at", null)
        .not("reminder_minutes", "is", null)
        .not("start_at", "is", null);

      if (events) {
        for (const ev of events) {
          if (!ev.start_at || ev.reminder_minutes === null) continue;
          const startMs = new Date(ev.start_at).getTime();
          const triggerMs = startMs - Number(ev.reminder_minutes) * 60_000;
          // Trigger if within [triggerMs, startMs + 15min]
          if (now >= triggerMs && now <= startMs + 15 * 60_000) {
            const timeLabel = formatISTTime(ev.start_at);
            const title = `Upcoming Event: ${ev.title}`;
            const body = `Starts at ${timeLabel} IST`;
            notify({ title, description: body, type: "reminder" });
            sendBrowserNotification(title, body, "/calendar");
            await supabase
              .from("calendar_events")
              .update({ reminder_triggered_at: new Date().toISOString() })
              .eq("id", ev.id);
          }
        }
      }

      // 2. Check tasks with reminder_at not yet triggered
      const { data: tasks } = await supabase
        .from("tasks")
        .select("id,title,reminder_at,reminder_triggered_at,status")
        .eq("user_id", userId)
        .neq("status", "completed")
        .is("reminder_triggered_at", null)
        .not("reminder_at", "is", null);

      if (tasks) {
        for (const t of tasks) {
          if (!t.reminder_at) continue;
          const remMs = new Date(t.reminder_at).getTime();
          if (now >= remMs && now <= remMs + 30 * 60_000) {
            const title = `Task Reminder: ${t.title}`;
            const body = `Due at ${formatISTTime(t.reminder_at)} IST`;
            notify({ title, description: body, type: "reminder" });
            sendBrowserNotification(title, body, "/daily");
            await supabase
              .from("tasks")
              .update({ reminder_triggered_at: new Date().toISOString() })
              .eq("id", t.id);
          }
        }
      }
    };

    void checkReminders();
    const timer = setInterval(() => {
      void checkReminders();
    }, 30_000);

    return () => clearInterval(timer);
  }, [userId, notify, sendBrowserNotification]);

  return null;
}
