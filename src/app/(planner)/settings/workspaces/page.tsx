import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { WorkspacesManagerClient } from "@/components/settings/workspaces-client";

export const dynamic = "force-dynamic";

export default async function WorkspacesSettingsPage() {
  const { userId, workspaces } = await requireUserPlannerContext();

  return <WorkspacesManagerClient userId={userId} initialWorkspaces={workspaces} />;
}
