import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { CheckCircle2, Database, KeyRound, Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";

export default function SetupPage() {
  const { isConfigured } = getSupabaseEnv();

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-4 py-12">
      <div className="w-full max-w-2xl space-y-6">
        <div className="text-center">
          <Badge variant="accent" className="mb-3">
            <Sparkles className="h-3 w-3" /> Mahi&apos;s 2027 Setup
          </Badge>
          <h1 className="font-serif text-3xl font-semibold text-text">
            Connect Your Supabase &amp; Google Configuration
          </h1>
          <p className="mt-2 text-sm text-text-muted">
            Mahi&apos;s 2027 keeps all personal data private in your own Supabase PostgreSQL
            database with Row Level Security. Configure your environment variables to begin.
          </p>
        </div>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>1. Environment Variables (.env.local)</CardTitle>
              <CardDescription>
                Copy <code>.env.example</code> to <code>.env.local</code> and add your real
                project keys.
              </CardDescription>
            </div>
            <Badge variant={isConfigured ? "success" : "warning"}>
              {isConfigured ? "Configured" : "Waiting for Keys"}
            </Badge>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto rounded-xl border border-border bg-surface-muted p-4 text-xs text-text">
{`NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key

# Optional until Phase 4 Google Drive linking:
GOOGLE_CLIENT_ID=your-google-oauth-client-id
GOOGLE_CLIENT_SECRET=your-google-oauth-client-secret
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-oauth-client-id
NEXT_PUBLIC_GOOGLE_API_KEY=your-google-picker-api-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
DRIVE_TOKEN_ENCRYPTION_KEY=your-32-byte-hex-key`}
            </pre>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-4 w-4 text-rose" />
                2. Apply Database Schema &amp; RLS Migration
              </CardTitle>
              <CardDescription>
                Run the SQL migration in <code>supabase/migrations/20261217000001_initial_schema.sql</code>{" "}
                inside your Supabase SQL Editor or via <code>supabase db push</code>.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-text-muted">
            <p className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-rose" />
              Enable <strong>Email/Password</strong> and <strong>Google</strong> under Supabase
              Authentication &rarr; Providers.
            </p>
            <p className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-success" />
              After saving <code>.env.local</code>, restart the Next.js server and continue to{" "}
              <Link href="/login" className="font-semibold text-rose underline">
                Sign In
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
