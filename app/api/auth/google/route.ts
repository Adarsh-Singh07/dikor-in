import { limitRequest } from "@/lib/rate-limit";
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

export async function POST(req: NextRequest) {
  const quota = await limitRequest(req,"auth/google",25,600);
  if (quota) return quota;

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

  const cleanEmail = supaUser.email.trim().toLowerCase();
  const fullName =
    typeof supaUser.user_metadata?.full_name === "string"
      ? supaUser.user_metadata.full_name
      : typeof supaUser.user_metadata?.name === "string"
        ? supaUser.user_metadata.name
        : undefined;

  let user = await dikorDB.findUserByEmail(cleanEmail);
  if (!user) {
    const displayName = (fullName || defaultNameFromEmail(cleanEmail)).trim().slice(0, 80);
    user = await dikorDB.createUser({
      name: displayName,
      email: cleanEmail,
      password: hashPassword(crypto.randomUUID()),
      role: "customer",
    });
  }

  if(user.role==="admin") return err("Use Studio admin sign in.",403);
  await dikorDB.claimGuestOrders(user.id, user.email, user.phone);

  const token = await signSession(user.id, user.role);
  const defaultDest = "/dashboard";
  const redirectTo = explicitNext ? sanitizeNext(explicitNext, defaultDest) : defaultDest;

  const res = NextResponse.json({
    ok: true,
    user: publicUser(user),
    redirectTo,
  });
  res.headers.set("Set-Cookie", sessionCookie(token));
  return res;
}
