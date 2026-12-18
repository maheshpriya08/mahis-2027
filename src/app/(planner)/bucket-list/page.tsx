import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { BucketListClient } from "@/components/workspaces/bucket-list-client";
import type { BucketListItem } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function BucketListPage() {
  const { userId } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("bucket_list_items")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  return <BucketListClient userId={userId} initialItems={(data || []) as BucketListItem[]} />;
}
