import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { decryptToken, encryptToken, getGoogleDriveEnv } from "@/lib/google-drive/crypto";

async function getValidAccessToken(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  userId: string
): Promise<{ token: string | null; status: "connected" | "expired" | "revoked" | "disconnected" }> {
  const { data: conn } = await supabase
    .from("google_drive_connections")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (!conn || !conn.encrypted_access_token) {
    return { token: null, status: "disconnected" };
  }

  const expiresAt = conn.token_expires_at ? new Date(conn.token_expires_at).getTime() : 0;
  const needsRefresh = expiresAt > 0 && expiresAt - Date.now() < 60_000;

  if (!needsRefresh && conn.status === "connected") {
    return { token: decryptToken(conn.encrypted_access_token), status: "connected" };
  }

  if (!conn.encrypted_refresh_token) {
    await supabase
      .from("google_drive_connections")
      .update({ status: "expired" })
      .eq("user_id", userId);
    return { token: null, status: "expired" };
  }

  const { clientId, clientSecret, isConfigured } = getGoogleDriveEnv();
  if (!isConfigured) {
    return { token: null, status: "expired" };
  }

  const refreshToken = decryptToken(conn.encrypted_refresh_token);
  const refreshRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  const refreshed = await refreshRes.json();
  if (!refreshRes.ok || !refreshed.access_token) {
    await supabase
      .from("google_drive_connections")
      .update({ status: "revoked" })
      .eq("user_id", userId);
    return { token: null, status: "revoked" };
  }

  const nextExpires = refreshed.expires_in
    ? new Date(Date.now() + Number(refreshed.expires_in) * 1000).toISOString()
    : null;

  await supabase
    .from("google_drive_connections")
    .update({
      encrypted_access_token: encryptToken(refreshed.access_token),
      token_expires_at: nextExpires,
      status: "connected",
    })
    .eq("user_id", userId);

  return { token: refreshed.access_token, status: "connected" };
}

export async function GET(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { token, status } = await getValidAccessToken(supabase, user.id);
  if (!token) {
    return NextResponse.json({ files: [], status }, { status: 200 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";
  const queryParts = ["trashed = false"];
  if (q) {
    const safeQ = q.replace(/'/g, "\\'");
    queryParts.push(`name contains '${safeQ}'`);
  }

  const driveUrl = new URL("https://www.googleapis.com/drive/v3/files");
  driveUrl.searchParams.set("pageSize", "20");
  driveUrl.searchParams.set(
    "fields",
    "files(id,name,mimeType,webViewLink,iconLink,thumbnailLink)"
  );
  driveUrl.searchParams.set("q", queryParts.join(" and "));

  const driveRes = await fetch(driveUrl.toString(), {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (driveRes.status === 401 || driveRes.status === 403) {
    await supabase
      .from("google_drive_connections")
      .update({ status: "revoked" })
      .eq("user_id", user.id);
    return NextResponse.json({ files: [], status: "revoked" }, { status: 200 });
  }

  const data = await driveRes.json();
  return NextResponse.json({ files: data.files || [], status: "connected" });
}
