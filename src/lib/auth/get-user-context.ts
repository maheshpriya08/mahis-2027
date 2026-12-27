import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Workspace } from "@/types/database";

export interface UserPlannerContext {
  userId: string;
  email: string;
  profile: Profile;
  workspaces: Workspace[];
}

/**
 * Cached per request with React cache(): the planner layout AND every page
 * call this, and without caching each navigation paid for auth + profile +
 * workspaces twice, sequentially, before any page data loaded.
 *
 * Auth uses getClaims() (validates the JWT, locally when asymmetric keys are
 * enabled) instead of getUser() (a network round-trip to Supabase Auth on
 * every call). Data queries still run under RLS with the user's JWT, so
 * authorization is unchanged. Falls back to getUser() if claims unavailable.
 *
 * Round 2 split: most pages only need the user id. They await
 * requireUserId() (claims only) so their data queries start immediately, in
 * parallel with the layout's profile + workspaces queries, instead of
 * waiting behind them on every navigation. The layout still loads the full
 * context, so the onboarding redirect is still enforced on every page.
 */
const getAuthIdentity = cache(
  async (): Promise<{ userId: string; email: string }> => {
    const supabase = await createClient();
    if (!supabase) redirect("/setup");

    const { data: claimsData } = await supabase.auth.getClaims();
    const claims = claimsData?.claims;
    if (claims?.sub) {
      return {
        userId: claims.sub,
        email: typeof claims.email === "string" ? claims.email : "",
      };
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect("/login");
    return { userId: user.id, email: user.email || "" };
  }
);

/** User id only — no profile/workspaces queries. For pages that need just this. */
export const requireUserId = cache(async (): Promise<string> => {
  const { userId } = await getAuthIdentity();
  return userId;
});

export const requireUserPlannerContext = cache(
  async (): Promise<UserPlannerContext> => {
    const [{ userId, email }, supabase] = await Promise.all([
      getAuthIdentity(),
      createClient(),
    ]);
    if (!supabase) redirect("/setup");

    const [profileRes, workspacesRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("workspaces").select("*").eq("user_id", userId).order("sort_order", { ascending: true }),
    ]);
    const profile = profileRes.data;
    if (!profile || !profile.onboarding_completed) redirect("/onboarding");

    return {
      userId,
      email: email || profile.email,
      profile: profile as Profile,
      workspaces: (workspacesRes.data || []) as Workspace[],
    };
  }
);
