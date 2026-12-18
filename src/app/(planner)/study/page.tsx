import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { StudyClient } from "@/components/workspaces/study-client";
import type { StudySubject, Task } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function StudyPage() {
  const { userId } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const [subjectsRes, tasksRes] = await Promise.all([
    supabase
      .from("study_subjects")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", userId)
      .eq("context", "study")
      .order("due_date", { ascending: true }),
  ]);

  return (
    <StudyClient
      userId={userId}
      initialSubjects={(subjectsRes.data || []) as StudySubject[]}
      initialTasks={(tasksRes.data || []) as Task[]}
    />
  );
}
