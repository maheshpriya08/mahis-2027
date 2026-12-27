import React, { Suspense } from "react";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { PlannerShell } from "@/components/layout/planner-shell";
import PlannerLoading from "./loading";

export const dynamic = "force-dynamic";

async function PlannerShellWithContext({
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

export default function PlannerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The layout itself must not await the profile/workspaces queries:
  // loading.tsx in this segment only wraps the page, not the layout, so
  // awaiting here delayed the first byte (blank screen, no skeleton) until
  // auth + profile + workspaces finished. With Suspense the skeleton
  // streams immediately and the shell + page stream in when ready; page
  // data queries run in parallel with the shell's queries.
  return (
    <Suspense fallback={<PlannerLoading />}>
      <PlannerShellWithContext>{children}</PlannerShellWithContext>
    </Suspense>
  );
}
