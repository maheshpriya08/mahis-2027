import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { CustomWorkspaceClient } from "@/components/workspaces/custom-workspace-client";
import type { WorkspaceItem, WorkspaceSection } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function CustomWorkspacePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { userId, workspaces } = await requireUserPlannerContext();
  const workspace = workspaces.find((w) => w.slug === slug);
  if (!workspace) {
    notFound();
  }

  const supabase = await createClient();
  if (!supabase) return null;

  const [sectionsRes, itemsRes] = await Promise.all([
    supabase
      .from("workspace_sections")
      .select("*")
      .eq("user_id", userId)
      .eq("workspace_id", workspace.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("workspace_items")
      .select("*")
      .eq("user_id", userId)
      .eq("workspace_id", workspace.id)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <CustomWorkspaceClient
      userId={userId}
      initialWorkspace={workspace}
      initialSections={(sectionsRes.data || []) as WorkspaceSection[]}
      initialItems={(itemsRes.data || []) as WorkspaceItem[]}
    />
  );
}
