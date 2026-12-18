import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { FinanceClient } from "@/components/workspaces/finance-client";
import type { FinanceCategory, FinanceFieldDef, FinanceRecord } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function FinancePage() {
  const { userId } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const [catRes, fieldRes, recRes] = await Promise.all([
    supabase
      .from("finance_categories")
      .select("*")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("finance_field_defs")
      .select("*")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("finance_records")
      .select("*")
      .eq("user_id", userId)
      .order("record_date", { ascending: false }),
  ]);

  return (
    <FinanceClient
      userId={userId}
      initialCategories={(catRes.data || []) as FinanceCategory[]}
      initialFieldDefs={(fieldRes.data || []) as FinanceFieldDef[]}
      initialRecords={(recRes.data || []) as FinanceRecord[]}
    />
  );
}
