import { NextResponse } from "next/server";
import { formatISTTime, getTodayIST } from "@/lib/datetime";
import {
  formatActivitySummaryBody,
  getDueActivityCheckinSlot,
} from "@/lib/push/checkin";
import {
  createServiceRoleClient,
  getWebPushEnv,
  sendPushToSubscriptions,
  type StoredPushSubscription,
} from "@/lib/push/web-push";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim() || "";
  const authHeader = request.headers.get("authorization") || "";
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!getWebPushEnv().isConfigured) {
    return NextResponse.json({ error: "VAPID keys not configured" }, { status: 503 });
  }

  const admin = createServiceRoleClient();
  if (!admin) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY not configured" },
      { status: 503 }
    );
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  let notificationsSent = 0;

  // Cache per-user push subscriptions during this run
  const subsCache = new Map<string, StoredPushSubscription[]>();
  const getUserSubs = async (userId: string) => {
    const cached = subsCache.get(userId);
    if (cached) return cached;
    const { data } = await admin
      .from("push_subscriptions")
      .select("id,endpoint,p256dh,auth")
      .eq("user_id", userId);
    const list = (data || []) as StoredPushSubscription[];
    subsCache.set(userId, list);
    return list;
  };

  const cleanupExpired = async (expiredIds: string[]) => {
    if (expiredIds.length === 0) return;
    await admin.from("push_subscriptions").delete().in("id", expiredIds);
  };

  // 1. Due Calendar Events
  const { data: events } = await admin
    .from("calendar_events")
    .select("id,user_id,title,start_at,reminder_minutes")
    .is("reminder_triggered_at", null)
    .not("reminder_minutes", "is", null)
    .not("start_at", "is", null)
    .limit(100);

  for (const ev of events || []) {
    if (!ev.start_at || ev.reminder_minutes === null) continue;
    const startMs = new Date(ev.start_at).getTime();
    const triggerMs = startMs - Number(ev.reminder_minutes) * 60_000;

    if (nowMs >= triggerMs && nowMs <= startMs + 60 * 60_000) {
      // Atomically claim so concurrent triggers don't double-notify
      const { data: claimed } = await admin
        .from("calendar_events")
        .update({ reminder_triggered_at: nowIso })
        .eq("id", ev.id)
        .is("reminder_triggered_at", null)
        .select("id");

      if (!claimed || claimed.length === 0) continue;

      const subs = await getUserSubs(ev.user_id);
      if (subs.length > 0) {
        const res = await sendPushToSubscriptions(
          subs,
          {
            title: `Upcoming Event: ${ev.title}`,
            body: `Starts at ${formatISTTime(ev.start_at)} IST`,
            url: "/calendar",
            tag: `event-${ev.id}`,
          },
          cleanupExpired
        );
        notificationsSent += res.sent;
      }
    }
  }

  // 2. Due Tasks
  const { data: tasks } = await admin
    .from("tasks")
    .select("id,user_id,title,reminder_at")
    .neq("status", "completed")
    .is("reminder_triggered_at", null)
    .not("reminder_at", "is", null)
    .lte("reminder_at", nowIso)
    .limit(100);

  for (const t of tasks || []) {
    if (!t.reminder_at) continue;
    const remMs = new Date(t.reminder_at).getTime();
    if (nowMs > remMs + 60 * 60_000) {
      // Mark stale un-triggered reminder from >1h ago without spamming
      await admin
        .from("tasks")
        .update({ reminder_triggered_at: nowIso })
        .eq("id", t.id)
        .is("reminder_triggered_at", null);
      continue;
    }

    const { data: claimed } = await admin
      .from("tasks")
      .update({ reminder_triggered_at: nowIso })
      .eq("id", t.id)
      .is("reminder_triggered_at", null)
      .select("id");

    if (!claimed || claimed.length === 0) continue;

    const subs = await getUserSubs(t.user_id);
    if (subs.length > 0) {
      const res = await sendPushToSubscriptions(
        subs,
        {
          title: `Task Reminder: ${t.title}`,
          body: `Reminder for ${formatISTTime(t.reminder_at)} IST`,
          url: "/daily",
          tag: `task-${t.id}`,
        },
        cleanupExpired
      );
      notificationsSent += res.sent;
    }
  }

  // 3. Scheduled Daily Activity Status Check-Ins (IST)
  const nowDate = new Date(nowMs);
  const todayIST = getTodayIST(nowDate);
  const { data: checkinProfiles } = await admin
    .from("profiles")
    .select(
      "user_id,name,activity_checkin_enabled,activity_checkin_interval_hours,activity_checkin_start_time,activity_checkin_end_time,last_activity_checkin_slot"
    )
    .eq("activity_checkin_enabled", true);

  for (const prof of checkinProfiles || []) {
    const dueSlot = getDueActivityCheckinSlot(
      nowDate,
      prof.activity_checkin_start_time || "05:30:00",
      prof.activity_checkin_end_time || "22:30:00",
      Number(prof.activity_checkin_interval_hours) || 3
    );

    if (!dueSlot || prof.last_activity_checkin_slot === dueSlot) {
      continue;
    }

    const subs = await getUserSubs(prof.user_id);
    if (subs.length === 0) {
      continue;
    }

    // Atomically claim this IST check-in slot so it never double-fires
    const { data: claimedProfile } = await admin
      .from("profiles")
      .update({ last_activity_checkin_slot: dueSlot })
      .eq("user_id", prof.user_id)
      .neq("last_activity_checkin_slot", dueSlot)
      .select("user_id");

    if (!claimedProfile || claimedProfile.length === 0) {
      continue;
    }

    const [tasksRes, habitsRes, habitLogsRes, healthRes] = await Promise.all([
      admin
        .from("tasks")
        .select("status")
        .eq("user_id", prof.user_id)
        .or(`scheduled_date.eq.${todayIST},due_date.eq.${todayIST}`),
      admin
        .from("habits")
        .select("id")
        .eq("user_id", prof.user_id)
        .eq("is_archived", false),
      admin
        .from("habit_logs")
        .select("habit_id")
        .eq("user_id", prof.user_id)
        .eq("log_date", todayIST)
        .eq("completed", true),
      admin
        .from("health_logs")
        .select("steps,water_ml")
        .eq("user_id", prof.user_id)
        .eq("log_date", todayIST)
        .maybeSingle(),
    ]);

    const dayTasks = tasksRes.data || [];
    const tasksTotal = dayTasks.length;
    const tasksDone = dayTasks.filter((t) => t.status === "completed").length;
    const habitsTotal = (habitsRes.data || []).length;
    const habitsDone = new Set((habitLogsRes.data || []).map((l) => l.habit_id)).size;

    const body = formatActivitySummaryBody({
      tasksDone,
      tasksTotal,
      habitsDone,
      habitsTotal,
      steps: healthRes.data?.steps,
      waterMl: healthRes.data?.water_ml,
    });

    const res = await sendPushToSubscriptions(
      subs,
      {
        title: `Activity Check-In (${prof.name || "Mahi"})`,
        body,
        url: "/",
        tag: `activity-checkin-${dueSlot}`,
      },
      cleanupExpired
    );
    notificationsSent += res.sent;
  }

  return NextResponse.json({
    ok: true,
    checkedAt: nowIso,
    notificationsSent,
  });
}
