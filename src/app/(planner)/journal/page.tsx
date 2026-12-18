import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { JournalClient } from "@/components/workspaces/journal-client";
import type { JournalEntry } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function JournalPage() {
  const { userId } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("journal_entries")
    .select("*")
    .eq("user_id", userId)
    .order("entry_date", { ascending: false });

  return <JournalClient userId={userId} initialEntries={(data || []) as JournalEntry[]} />;
}
