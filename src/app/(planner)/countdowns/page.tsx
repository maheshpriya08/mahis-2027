import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/auth/get-user-context";
import { CountdownsClient } from "@/components/planner/countdowns-client";
import type { Countdown } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function CountdownsPage() {
  const userId = await requireUserId();
  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("countdowns")
    .select("*")
    .eq("user_id", userId)
    .order("target_date", { ascending: true });

  return <CountdownsClient userId={userId} initialCountdowns={(data || []) as Countdown[]} />;
}
