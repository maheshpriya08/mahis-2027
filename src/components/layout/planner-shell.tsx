"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { ReminderWatcher } from "@/components/providers/reminder-watcher";
import type { Profile, Workspace } from "@/types/database";

// Quick-add is only needed after tapping the button; keep its code out of
// every page's initial bundle and load it on first open.
const QuickAddModal = dynamic(
  () =>
    import("@/components/planner/quick-add-modal").then((m) => m.QuickAddModal),
  { ssr: false }
);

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
  const [quickAddMounted, setQuickAddMounted] = useState(false);

  return (
    <AppShell
      profile={profile}
      initialWorkspaces={workspaces}
      onOpenQuickAdd={() => {
        setQuickAddMounted(true);
        setQuickAddOpen(true);
      }}
      onOpenSearch={() => router.push("/search")}
    >
      <ReminderWatcher userId={profile.user_id} />
      {children}
      {quickAddMounted && (
        <QuickAddModal
          open={quickAddOpen}
          onClose={() => setQuickAddOpen(false)}
          userId={profile.user_id}
        />
      )}
    </AppShell>
  );
}
