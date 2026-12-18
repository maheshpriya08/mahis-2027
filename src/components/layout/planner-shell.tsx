"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { QuickAddModal } from "@/components/planner/quick-add-modal";
import { ReminderWatcher } from "@/components/providers/reminder-watcher";
import type { Profile, Workspace } from "@/types/database";

export function PlannerShell({
  profile,
  workspaces,
  children,
}: {
  profile: Profile;
  workspaces: Workspace[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  return (
    <AppShell
      profile={profile}
      initialWorkspaces={workspaces}
      onOpenQuickAdd={() => setQuickAddOpen(true)}
      onOpenSearch={() => router.push("/search")}
    >
      <ReminderWatcher userId={profile.user_id} />
      {children}
      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        userId={profile.user_id}
      />
    </AppShell>
  );
}
