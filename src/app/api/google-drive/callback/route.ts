import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { encryptToken, getGoogleDriveEnv } from "@/lib/google-drive/crypto";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const oauthError = searchParams.get("error");
  const { clientId, clientSecret, appUrl, isConfigured } = getGoogleDriveEnv();

  if (oauthError) {
    return NextResponse.redirect(
      new URL(`/settings?drive_error=${encodeURIComponent(oauthError)}#google-drive`, appUrl)
    );
  }

  const cookieStore = await cookies();
  const savedState = cookieStore.get("gdrive_oauth_state")?.value;
  cookieStore.delete("gdrive_oauth_state");

  if (!code || !state || !savedState || state !== savedState || !isConfigured) {
    return NextResponse.redirect(
      new URL("/settings?drive_error=invalid_state#google-drive", appUrl)
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.redirect(new URL("/setup", appUrl));
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", appUrl));
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${appUrl}/api/google-drive/callback`,
        grant_type: "authorization_code",
      }),
    });

    const tokens = await tokenRes.json();
    if (!tokenRes.ok || !tokens.access_token) {
      throw new Error(tokens.error_description || "Token exchange failed");
    }

    let googleEmail = "";
    const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (userInfoRes.ok) {
      const info = await userInfoRes.json();
      googleEmail = info.email || "";
    }

    const expiresAt = tokens.expires_in
      ? new Date(Date.now() + Number(tokens.expires_in) * 1000).toISOString()
      : null;

    const upsertPayload: Record<string, unknown> = {
      user_id: user.id,
      google_email: googleEmail,
      encrypted_access_token: encryptToken(tokens.access_token),
      token_expires_at: expiresAt,
      scope: tokens.scope || "",
      status: "connected",
    };

    if (tokens.refresh_token) {
      upsertPayload.encrypted_refresh_token = encryptToken(tokens.refresh_token);
    }

    const { error: dbError } = await supabase
      .from("google_drive_connections")
      .upsert(upsertPayload, { onConflict: "user_id" });

    if (dbError) throw dbError;

    return NextResponse.redirect(new URL("/settings?drive_connected=1#google-drive", appUrl));
  } catch {
    return NextResponse.redirect(
      new URL("/settings?drive_error=token_exchange_failed#google-drive", appUrl)
    );
  }
}
