import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getWebPushEnv,
  sendPushToSubscriptions,
  type StoredPushSubscription,
} from "@/lib/push/web-push";

export async function POST() {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!getWebPushEnv().isConfigured) {
    return NextResponse.json(
      { error: "Web Push VAPID keys are not configured on the server." },
      { status: 503 }
    );
  }

  const { data: subs, error } = await supabase
    .from("push_subscriptions")
    .select("id,endpoint,p256dh,auth")
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!subs || subs.length === 0) {
    return NextResponse.json(
      { error: "No subscribed devices found. Enable Lock-Screen Push first." },
      { status: 400 }
    );
  }

  const result = await sendPushToSubscriptions(
    subs as StoredPushSubscription[],
    {
      title: "Mahi's 2027",
      body: "Lock-screen push notifications are active!",
      url: "/",
      tag: "mahis-2027-test-push",
    },
    async (expiredIds) => {
      await supabase
        .from("push_subscriptions")
        .delete()
        .eq("user_id", user.id)
        .in("id", expiredIds);
    }
  );

  return NextResponse.json(result);
}
