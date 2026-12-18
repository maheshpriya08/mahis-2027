import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { QuotesClient } from "@/components/planner/quotes-client";
import type { Quote } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function QuotesPage() {
  const { userId } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("quotes")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  return <QuotesClient userId={userId} initialQuotes={(data || []) as Quote[]} />;
}
