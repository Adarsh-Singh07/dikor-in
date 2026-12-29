import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://zhytlgekhfjjechsxmwi.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

// Implicit flow avoids localStorage code_verifier loss across in-app webviews and www/apex redirects;
// /auth/callback also supports ?code= exchange as a fallback.
export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        flowType: "implicit",
        // The callback is the only consumer of the OAuth response.
        detectSessionInUrl: false,
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey && supabaseAnonKey.length > 20);
}

export async function startGoogleSignIn(next: string) {
  if (!supabase) throw new Error("Use email sign-in while Google is unavailable.");
  try {
    sessionStorage.setItem("dikor_oauth_next", next);
  } catch {
    // Use the default dashboard if the browser blocks storage.
  }
  // Use one exact, allow-listed callback regardless of the checkout step.
  return supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin + "/auth/callback" },
  });
}
