import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { dikorDB } from "@/lib/db";
import { publicUser } from "@/lib/store";
import { hashPassword } from "@/lib/crypto-auth";
import { signSession, sessionCookie } from "@/lib/auth";
import { err } from "@/lib/api-lib";

function sanitizeNext(raw: string | null | undefined, fallback = "/dashboard"): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\") || /[\r\n]/.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}

function defaultNameFromEmail(email: string): string {
  const local = email.split("@")[0] || "Customer";
  const cleaned = local.replace(/[._-]+/g, " ").trim();
  if (!cleaned) return "DIKOR Customer";
  return cleaned
    .split(/\s+/)
    .slice(0, 3)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
  if (!url || !anonKey || anonKey.length <= 20) return null;
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function isVerifiedOAuthEmail(supaUser: {
  email?: string | null;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
}): boolean {
  if (!supaUser.email) return false;
  if (supaUser.user_metadata?.email_verified === false) return false;
  return Boolean(
    supaUser.email_confirmed_at ||
      supaUser.confirmed_at ||
      supaUser.user_metadata?.email_verified === true ||
      supaUser.app_metadata?.provider === "google"
  );
}

async function issueSessionForGoogleUser(params: {
  email: string;
  fullName?: string;
  explicitNext: string | null;
}) {
  const cleanEmail = params.email.trim().toLowerCase();
  let user = await dikorDB.findUserByEmail(cleanEmail);

  if (!user) {
    const displayName = (params.fullName || defaultNameFromEmail(cleanEmail)).trim().slice(0, 80);
    user = await dikorDB.createUser({
      name: displayName,
      email: cleanEmail,
      password: hashPassword(crypto.randomUUID()),
      role: "customer",
    });
  }

  await dikorDB.claimGuestOrders(user.id, user.email, user.phone);

  const token = await signSession(user.id, user.role);
  const defaultDest = user.role === "admin" ? "/admin" : "/dashboard";
  const redirectTo = params.explicitNext ? sanitizeNext(params.explicitNext, defaultDest) : defaultDest;

  return {
    user: publicUser(user),
    cookieHeader: sessionCookie(token),
    redirectTo,
  };
}

function buildHashBridgeHtml(explicitNext: string | null): string {
  const safeNextJson = JSON.stringify(explicitNext);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Completing Sign In - DIKOR</title>
</head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#FAF7F2;color:#1C1917;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:24px;">
  <div style="max-width:420px;width:100%;background:#FFFFFF;border:1px solid #E5DEC9;padding:32px;text-align:center;">
    <p style="margin:0;font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#9E7B34;font-weight:700;">DIKOR · A Brand of Qanimo</p>
    <h1 style="margin:12px 0 8px 0;font-size:22px;font-weight:600;">Completing Google sign-in</h1>
    <p id="status-msg" style="margin:0;font-size:14px;color:#57534E;">Verifying your session with DIKOR...</p>
  </div>
  <script>
    (function () {
      var explicitNext = ${safeNextJson};
      var hash = window.location.hash ? window.location.hash.slice(1) : "";
      var params = new URLSearchParams(hash);
      var accessToken = params.get("access_token");
      var errMsg = params.get("error_description") || params.get("error");

      function fail(msg) {
        var qs = new URLSearchParams();
        qs.set("error", msg || "Google sign-in could not be completed.");
        if (explicitNext) qs.set("next", explicitNext);
        window.location.replace("/auth?" + qs.toString());
      }

      if (errMsg) {
        fail(errMsg);
        return;
      }

      if (!accessToken) {
        fail("Missing Google sign-in token. Please try again.");
        return;
      }

      fetch("/auth/callback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access_token: accessToken, next: explicitNext })
      })
        .then(function (r) {
          return r.json().then(function (d) { return { ok: r.ok, data: d }; });
        })
        .then(function (res) {
          if (!res.ok) {
            fail(res.data && res.data.error ? res.data.error : "Google verification failed.");
            return;
          }
          window.location.replace((res.data && res.data.redirectTo) || "/dashboard");
        })
        .catch(function () {
          fail("Network error while verifying Google session.");
        });
    })();
  </script>
</body>
</html>`;
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const code = sp.get("code");
  const errorParam = sp.get("error_description") || sp.get("error");
  const rawNext = sp.get("next");
  const explicitNext = rawNext ? sanitizeNext(rawNext, "/dashboard") : null;

  if (errorParam) {
    const authUrl = new URL("/auth", req.url);
    authUrl.searchParams.set("error", errorParam);
    if (explicitNext) authUrl.searchParams.set("next", explicitNext);
    return NextResponse.redirect(authUrl);
  }

  if (code) {
    const supabase = getServerSupabase();
    if (!supabase) {
      const authUrl = new URL("/auth", req.url);
      authUrl.searchParams.set("error", "Google authentication is not configured.");
      if (explicitNext) authUrl.searchParams.set("next", explicitNext);
      return NextResponse.redirect(authUrl);
    }

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data?.session?.access_token) {
      const authUrl = new URL("/auth", req.url);
      authUrl.searchParams.set("error", error?.message || "Google code exchange failed.");
      if (explicitNext) authUrl.searchParams.set("next", explicitNext);
      return NextResponse.redirect(authUrl);
    }

    const { data: userData, error: userErr } = await supabase.auth.getUser(data.session.access_token);
    const supaUser = userData?.user || data.user;

    if (userErr || !supaUser || !isVerifiedOAuthEmail(supaUser) || !supaUser.email) {
      const authUrl = new URL("/auth", req.url);
      authUrl.searchParams.set("error", "Verified Google email is required.");
      if (explicitNext) authUrl.searchParams.set("next", explicitNext);
      return NextResponse.redirect(authUrl);
    }

    const fullName =
      typeof supaUser.user_metadata?.full_name === "string"
        ? supaUser.user_metadata.full_name
        : typeof supaUser.user_metadata?.name === "string"
          ? supaUser.user_metadata.name
          : undefined;

    const session = await issueSessionForGoogleUser({
      email: supaUser.email,
      fullName,
      explicitNext,
    });

    const res = NextResponse.redirect(new URL(session.redirectTo, req.url));
    res.headers.set("Set-Cookie", session.cookieHeader);
    return res;
  }

  return new NextResponse(buildHashBridgeHtml(explicitNext), {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const accessToken = typeof body?.access_token === "string" ? body.access_token.trim() : "";
  const rawNext = typeof body?.next === "string" ? body.next : null;
  const explicitNext = rawNext ? sanitizeNext(rawNext, "/dashboard") : null;

  if (!accessToken) {
    return err("Access token is required.", 400);
  }

  const supabase = getServerSupabase();
  if (!supabase) {
    return err("Google authentication is not configured.", 503);
  }

  const { data, error } = await supabase.auth.getUser(accessToken);
  if (error || !data?.user) {
    return err("Invalid or expired Google session.", 401);
  }

  const supaUser = data.user;
  if (!isVerifiedOAuthEmail(supaUser) || !supaUser.email) {
    return err("A verified Google email address is required.", 403);
  }

  const fullName =
    typeof supaUser.user_metadata?.full_name === "string"
      ? supaUser.user_metadata.full_name
      : typeof supaUser.user_metadata?.name === "string"
        ? supaUser.user_metadata.name
        : undefined;

  const session = await issueSessionForGoogleUser({
    email: supaUser.email,
    fullName,
    explicitNext,
  });

  const res = NextResponse.json({
    ok: true,
    user: session.user,
    redirectTo: session.redirectTo,
  });
  res.headers.set("Set-Cookie", session.cookieHeader);
  return res;
}
