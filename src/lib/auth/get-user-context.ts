import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Workspace } from "@/types/database";

export interface UserPlannerContext {
  userId: string;
  email: string;
  profile: Profile;
  workspaces: Workspace[];
}

export async function requireUserPlannerContext(): Promise<UserPlannerContext> {
  const supabase = await createClient();
  if (!supabase) {
    redirect("/setup");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!profile || !profile.onboarding_completed) {
    redirect("/onboarding");
  }

  const { data: workspaces } = await supabase
    .from("workspaces")
    .select("*")
    .eq("user_id", user.id)
    .order("sort_order", { ascending: true });

  return {
    userId: user.id,
    email: user.email || profile.email,
    profile: profile as Profile,
    workspaces: (workspaces || []) as Workspace[],
  };
}
