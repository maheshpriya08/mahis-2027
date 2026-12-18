"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Loader2, Sparkles } from "lucide-react";

export default function OnboardingPage() {
  const router = useRouter();
  const [name, setName] = useState("Mahi");
  const [email, setEmail] = useState("");
  const [plannerName, setPlannerName] = useState("Mahi's 2027");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadUser = async () => {
      const supabase = createClient();
      if (!supabase) {
        router.push("/setup");
        return;
      }
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }
      setEmail(user.email || "");
      const metaName =
        (user.user_metadata?.full_name as string | undefined) ||
        (user.user_metadata?.name as string | undefined) ||
        "Mahi";
      setName(metaName);

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (profile?.onboarding_completed) {
        router.push("/");
        return;
      }
      if (profile?.name) setName(profile.name);
      if (profile?.email) setEmail(profile.email);
      if (profile?.planner_name) setPlannerName(profile.planner_name);
      setLoading(false);
    };

    void loadUser();
  }, [router]);

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim() || !plannerName.trim()) {
      setError("Please fill in your name, email, and planner name.");
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    setSubmitting(true);
    try {
      const { error: rpcError } = await supabase.rpc("initialize_user_planner", {
        p_name: name.trim(),
        p_email: email.trim(),
        p_planner_name: plannerName.trim(),
      });
      if (rpcError) throw rpcError;

      router.push("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not initialize your 2027 planner. Ensure the database migration has been applied."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg">
        <Loader2 className="h-6 w-6 animate-spin text-rose" />
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-rose">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-3xl font-semibold text-text">Welcome to 2027</h1>
          <p className="mt-1 text-sm text-text-muted">
            Confirm your profile details to prepare your personal workspaces.
          </p>
        </div>

        <Card className="p-6">
          <CardHeader>
            <div>
              <CardTitle>Personalize Your Planner</CardTitle>
              <CardDescription>
                Simple setup — just your name, email, and planner title.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleComplete} className="space-y-4">
              <div>
                <Label htmlFor="onboard-name">Name</Label>
                <Input
                  id="onboard-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="onboard-email">Email</Label>
                <Input
                  id="onboard-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="onboard-planner">Planner Name</Label>
                <Input
                  id="onboard-planner"
                  value={plannerName}
                  onChange={(e) => setPlannerName(e.target.value)}
                  required
                />
              </div>

              {error ? (
                <div
                  role="alert"
                  className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger"
                >
                  {error}
                </div>
              ) : null}

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Enter {plannerName || "Mahi's 2027"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
