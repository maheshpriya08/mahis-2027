import { createClient } from "@/lib/supabase/server";
import { requireUserPlannerContext } from "@/lib/auth/get-user-context";
import { getGoogleDriveEnv } from "@/lib/google-drive/crypto";
import { SettingsClient } from "@/components/settings/settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { userId, profile } = await requireUserPlannerContext();
  const supabase = await createClient();
  if (!supabase) return null;

  const { data: driveConn } = await supabase
    .from("google_drive_connections")
    .select("google_email,status")
    .eq("user_id", userId)
    .maybeSingle();

  const { isConfigured } = getGoogleDriveEnv();

  return (
    <SettingsClient
      profile={profile}
      driveConnection={
        (driveConn as {
          google_email: string;
          status: "connected" | "expired" | "revoked";
        } | null) || null
      }
      driveConfigured={isConfigured}
    />
  );
}
