import React from "react";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { PlannerShell } from "@/components/layout/planner-shell";

export const dynamic = "force-dynamic";

export default async function PlannerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile, workspaces } = await requireUserPlannerContext();

  return (
    <PlannerShell profile={profile} workspaces={workspaces}>
      {children}
    </PlannerShell>
  );
}
