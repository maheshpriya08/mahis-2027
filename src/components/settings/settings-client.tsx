"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  Download,
  FolderOpen,
  Layers,
  Moon,
  Save,
  Sun,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useTheme } from "@/components/providers/theme-provider";
import { useToast } from "@/components/providers/toast-provider";
import { usePwa } from "@/components/providers/pwa-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import type { Profile } from "@/types/database";

export function SettingsClient({
  profile,
  driveConnection,
  driveConfigured,
}: {
  profile: Profile;
  driveConnection: {
    google_email: string;
    status: "connected" | "expired" | "revoked";
  } | null;
  driveConfigured: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { theme, setTheme } = useTheme();
  const { notify } = useToast();
  const {
    canInstall,
    installApp,
    notificationPermission,
    pushSupported,
    pushSubscribed,
    requestNotificationPermission,
    subscribeToPush,
    unsubscribeFromPush,
    sendTestPush,
    sendBrowserNotification,
  } = usePwa();

  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [plannerName, setPlannerName] = useState(profile.planner_name);
  const [saving, setSaving] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    if (searchParams.get("drive_connected") === "1") {
      notify({ title: "Google Drive connected", type: "success" });
    } else if (searchParams.get("drive_error")) {
      notify({
        title: "Google Drive authorization issue",
        description: searchParams.get("drive_error") || "Check configuration",
        type: "error",
      });
    }
  }, [searchParams, notify]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !plannerName.trim()) {
      notify({ title: "Name, email, and planner name are required", type: "error" });
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          name: name.trim(),
          email: email.trim(),
          planner_name: plannerName.trim(),
        })
        .eq("user_id", profile.user_id);
      if (error) throw error;
      notify({ title: "Profile updated", type: "success" });
      router.refresh();
    } catch (err) {
      notify({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnectDrive = async () => {
    await fetch("/api/google-drive/disconnect", { method: "POST" });
    notify({ title: "Google Drive disconnected", type: "info" });
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">Settings &amp; Integrations</h1>
          <p className="text-xs text-text-muted">
            Manage your profile, theme, workspaces, notifications, PWA, and Google Drive.
          </p>
        </div>
        <Link href="/settings/workspaces">
          <Button size="sm" variant="secondary">
            <Layers className="h-4 w-4" /> Customize Workspaces
          </Button>
        </Link>
      </div>

      {/* Profile */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Profile</CardTitle>
            <CardDescription>Personal details for your single-user 2027 planner</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="set-name">Name</Label>
              <Input
                id="set-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="set-email">Email</Label>
              <Input
                id="set-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="set-planner">Planner Name</Label>
              <Input
                id="set-planner"
                value={plannerName}
                onChange={(e) => setPlannerName(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-3 flex justify-end">
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Profile"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Appearance & Theme */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>Switch between Pastel Pink Light and Dark themes</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button
            variant={theme === "light" ? "primary" : "outline"}
            onClick={() => setTheme("light")}
          >
            <Sun className="h-4 w-4" /> Pastel Pink &amp; White (Light)
          </Button>
          <Button
            variant={theme === "dark" ? "primary" : "outline"}
            onClick={() => setTheme("dark")}
          >
            <Moon className="h-4 w-4" /> Elegant Dark
          </Button>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card id="notifications">
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-rose" />
              Notifications &amp; iPhone Lock-Screen Push (IST)
            </CardTitle>
            <CardDescription>
              In-app pop-ups, browser alerts, and background Web Push even when the app is closed.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge
              variant={
                notificationPermission === "granted"
                  ? "success"
                  : notificationPermission === "denied"
                  ? "danger"
                  : "warning"
              }
            >
              Permission: {notificationPermission}
            </Badge>
            <Badge variant={pushSubscribed ? "success" : "muted"}>
              {pushSubscribed ? "Lock-Screen Push: Active" : "Lock-Screen Push: Off"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {notificationPermission !== "granted" ? (
              <Button
                size="sm"
                disabled={pushBusy}
                onClick={async () => {
                  setPushBusy(true);
                  const res = await requestNotificationPermission();
                  setPushBusy(false);
                  if (res === "denied") {
                    notify({
                      title: "Browser notifications blocked",
                      description:
                        "In-app pop-ups will continue working. Allow notifications in device/browser settings to enable lock-screen alerts.",
                      type: "info",
                    });
                  } else if (res === "granted") {
                    notify({
                      title: "Notifications enabled",
                      description: "Background lock-screen push registered for this device.",
                      type: "success",
                    });
                  }
                }}
              >
                Enable Lock-Screen Notifications
              </Button>
            ) : pushSupported && !pushSubscribed ? (
              <Button
                size="sm"
                disabled={pushBusy}
                onClick={async () => {
                  setPushBusy(true);
                  const res = await subscribeToPush();
                  setPushBusy(false);
                  if (res.ok) {
                    notify({ title: "Lock-Screen Push enabled on this device", type: "success" });
                  } else {
                    notify({ title: "Could not enable push", description: res.error, type: "error" });
                  }
                }}
              >
                Activate Background Push
              </Button>
            ) : pushSubscribed ? (
              <Button
                size="sm"
                variant="outline"
                disabled={pushBusy}
                onClick={async () => {
                  setPushBusy(true);
                  await unsubscribeFromPush();
                  setPushBusy(false);
                  notify({ title: "Lock-Screen Push disabled on this device", type: "info" });
                }}
              >
                Disable Push on This Device
              </Button>
            ) : null}

            <Button
              size="sm"
              variant="secondary"
              disabled={pushBusy}
              onClick={async () => {
                setPushBusy(true);
                const pushRes = await sendTestPush();
                setPushBusy(false);
                if (pushRes.ok) {
                  notify({
                    title: "Lock-Screen Push Sent",
                    description: `Delivered to ${pushRes.sent || 1} device(s). Lock your phone or close the app to verify.`,
                    type: "success",
                  });
                } else {
                  notify({
                    title: "Reminder Test (In-App)",
                    description: pushRes.error || "In-app notification active.",
                    type: "reminder",
                  });
                  sendBrowserNotification(
                    "Mahi's 2027",
                    "Browser notifications are active for your IST reminders."
                  );
                }
              }}
            >
              Send Test Notification
            </Button>
          </div>
          {!pushSupported ? (
            <p className="text-xs text-text-muted">
              On iPhone (iOS 16.4+), open Mahi&apos;s 2027 in Safari, tap{" "}
              <strong>Share &rarr; Add to Home Screen</strong>, and open it from your Home Screen to
              activate lock-screen push.
            </p>
          ) : null}
          {notificationPermission === "denied" ? (
            <p className="text-xs text-text-muted">
              Notification permission is currently denied. In-app pop-up reminders remain active,
              and you can re-enable OS alerts in iOS Settings &rarr; Notifications.
            </p>
          ) : null}
        </CardContent>
      </Card>

      {/* Google Drive Integration */}
      <Card id="google-drive">
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-rose" />
              Google Drive Integration
            </CardTitle>
            <CardDescription>
              Link documents and vision board images securely via OAuth 2.0.
            </CardDescription>
          </div>
          <Badge
            variant={
              driveConnection?.status === "connected"
                ? "success"
                : driveConnection?.status
                ? "warning"
                : "default"
            }
          >
            {driveConnection ? driveConnection.status : "Not connected"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          {!driveConfigured ? (
            <p className="text-xs text-text-muted">
              Configure <code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code>, and{" "}
              <code>DRIVE_TOKEN_ENCRYPTION_KEY</code> in <code>.env.local</code> to enable Google
              Drive OAuth.
            </p>
          ) : driveConnection?.status === "connected" ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-xs text-text-muted">
                <CheckCircle2 className="h-4 w-4 text-success" />
                Connected as <strong>{driveConnection.google_email || "Google Account"}</strong>
              </p>
              <Button size="sm" variant="danger" onClick={handleDisconnectDrive}>
                Disconnect Drive
              </Button>
            </div>
          ) : (
            <a href="/api/google-drive/connect">
              <Button size="sm">
                <FolderOpen className="h-4 w-4" />
                {driveConnection ? "Re-authorize Google Drive" : "Connect Google Drive"}
              </Button>
            </a>
          )}
        </CardContent>
      </Card>

      {/* PWA Installability */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Download className="h-4 w-4 text-rose" />
              Install Mahi&apos;s 2027 App (PWA)
            </CardTitle>
            <CardDescription>
              Online-only Progressive Web App in standalone display mode.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {canInstall ? (
            <Button size="sm" onClick={installApp}>
              <Download className="h-4 w-4" /> Install App
            </Button>
          ) : (
            <p className="text-xs text-text-muted">
              Use your browser&apos;s &ldquo;Install App&rdquo; or &ldquo;Add to Home Screen&rdquo;
              menu option to launch Mahi&apos;s 2027 as a standalone app.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
