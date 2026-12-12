"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { GoldButton, Field, inputCls } from "@/components/ui";
import { api, useAuth } from "@/lib/client";
import { supabase } from "@/lib/supabase";

type ViewMode = "customer" | "admin";
type OtpStep = "email" | "code";

function sanitizeNext(raw: string | null): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "";
  }
  return trimmed;
}

function GoogleGlyph() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.09A11.99 11.99 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A11.99 11.99 0 0 0 1.28 6.62l4 3.09C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  );
}

function AuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refresh } = useAuth();

  const nextUrl = sanitizeNext(searchParams.get("next"));
  const initialError = searchParams.get("error") || "";

  const [viewMode, setViewMode] = useState<ViewMode>("customer");
  const [otpStep, setOtpStep] = useState<OtpStep>("email");
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (initialError) {
      setError(initialError);
    }
  }, [initialError]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleGoogleSignIn = async () => {
    setError("");
    setNotice("");
    if (!supabase) {
      setError("Google sign-in is unavailable right now. Please sign in with your email verification code below.");
      return;
    }

    setGoogleBusy(true);
    try {
      const targetNext = nextUrl || "/dashboard";
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(targetNext)}`;
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (oauthErr) {
        setError(oauthErr.message || "Could not start Google sign-in.");
        setGoogleBusy(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start Google sign-in.");
      setGoogleBusy(false);
    }
  };

  const requestOtp = async (ev?: React.FormEvent) => {
    if (ev) ev.preventDefault();
    setError("");
    setNotice("");

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError("Please enter your email address.");
      return;
    }

    setBusy(true);
    try {
      const data = await api<{ ok: boolean; cooldownSeconds?: number }>("/api/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ email: cleanEmail }),
      });
      setEmail(cleanEmail);
      setOtpStep("code");
      setOtpCode("");
      setCooldown(data.cooldownSeconds || 45);
      setNotice(`We sent a 6-digit code to ${cleanEmail}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send verification code.");
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError("");
    setNotice("");

    const cleanCode = otpCode.trim().replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleanCode)) {
      setError("Please enter the 6-digit code from your email.");
      return;
    }

    setBusy(true);
    try {
      const data = await api<{ user: { role: "customer" | "admin" } }>("/api/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({ email: email.trim().toLowerCase(), code: cleanCode }),
      });
      refresh();
      const destination = nextUrl || (data.user.role === "admin" ? "/admin" : "/dashboard");
      router.push(destination);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  };

  const submitAdminLogin = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);

    try {
      const data = await api<{ user: { role: "customer" | "admin" } }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password: adminPassword,
        }),
      });
      refresh();
      const destination = nextUrl || (data.user.role === "admin" ? "/admin" : "/dashboard");
      router.push(destination);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl items-center justify-center bg-[#FAF7F2] px-4 pb-16 pt-28 sm:px-6 md:px-8">
      <div className="grid w-full max-w-4xl overflow-hidden border border-[#1C1917]/15 bg-white md:grid-cols-2">
        {/* Studio side */}
        <div className="hidden flex-col justify-between bg-[#1C1917] p-10 text-[#FAF7F2] md:flex">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/dikor-logo-light.svg" alt="DIKOR" className="h-12 w-auto shrink-0 self-start" draggable={false} />
          <div>
            <h2 className="mt-8 font-display text-4xl leading-tight">Track every stage from sculpt to dispatch.</h2>
            <p className="mt-4 text-sm leading-relaxed text-[#FAF7F2]/80">
              Sign in with Google or a 6-digit email code to inspect your 360-degree craft proof video, clear balance payments, and download tax invoices.
            </p>
            <div className="mt-6 border border-[#9E7B34]/35 bg-[#26221F] p-4 text-xs text-[#FAF7F2]">
              <p className="font-semibold text-[#E9CE7A]">Resuming a guest order?</p>
              <p className="mt-1 text-[#FAF7F2]/75">
                Use the same email address from your order form to link existing studio orders automatically.
              </p>
            </div>
          </div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#FAF7F2]/60">dikor.in · A Brand of Qanimo</p>
        </div>

        {/* Form panel */}
        <div className="flex min-h-[520px] flex-col justify-between p-6 sm:p-8 md:p-10">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#9E7B34]">
              {viewMode === "admin" ? "Studio Access" : "Customer Sign In"}
            </p>
            <h1 className="mt-2 font-display text-3xl text-[#1C1917] sm:text-4xl">
              {viewMode === "admin" ? "Studio Admin Sign In" : "Sign in to DIKOR"}
            </h1>
            <p className="mt-2 text-sm text-[#57534E]">
              {viewMode === "admin"
                ? "Restricted to authorised Jalandhar studio team members."
                : "Passwordless sign-in via Google or a one-time email code."}
            </p>

            {nextUrl && viewMode === "customer" && (
              <div className="mt-4 border border-[#9E7B34]/40 bg-[#FAF7F2] px-4 py-3 text-xs font-medium text-[#1C1917]">
                Sign in to continue directly to your order and keep your uploaded photos intact.
              </div>
            )}

            {viewMode === "customer" ? (
              <div className="mt-6 space-y-5">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={googleBusy || busy}
                  className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-3 rounded-sm border border-[#1C1917]/20 bg-white px-5 py-3 text-sm font-semibold text-[#1C1917] transition-colors hover:border-[#1C1917] hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <GoogleGlyph />
                  <span>{googleBusy ? "Connecting to Google..." : "Continue with Google"}</span>
                </button>

                <div className="flex items-center gap-3">
                  <span className="h-px flex-1 bg-[#1C1917]/15" aria-hidden="true" />
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#57534E]">
                    or email code
                  </span>
                  <span className="h-px flex-1 bg-[#1C1917]/15" aria-hidden="true" />
                </div>

                {otpStep === "email" ? (
                  <form onSubmit={requestOtp} className="space-y-4">
                    <Field label="Email Address">
                      <input
                        type="email"
                        autoComplete="email"
                        className={`${inputCls} min-h-[44px]`}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        required
                      />
                    </Field>

                    {notice && (
                      <p className="border border-[#9E7B34]/40 bg-[#FAF7F2] px-4 py-3 text-sm text-[#1C1917]">
                        {notice}
                      </p>
                    )}

                    {error && (
                      <p role="alert" className="border border-[#1C1917]/25 bg-[#F4EFEA] px-4 py-3 text-sm font-medium text-[#1C1917]">
                        {error}
                      </p>
                    )}

                    <GoldButton type="submit" disabled={busy || googleBusy} className="w-full cursor-pointer">
                      {busy ? "Sending Code..." : "Send Verification Code"}
                    </GoldButton>
                  </form>
                ) : (
                  <form onSubmit={verifyOtp} className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border border-[#1C1917]/10 bg-[#FAF7F2] px-4 py-3 text-xs text-[#1C1917]">
                      <span>
                        Code sent to <strong>{email}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpStep("email");
                          setOtpCode("");
                          setError("");
                          setNotice("");
                        }}
                        className="min-h-[44px] cursor-pointer px-2 font-semibold text-[#9E7B34] underline underline-offset-4 hover:text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
                      >
                        Change email
                      </button>
                    </div>

                    <Field label="6-Digit Verification Code" hint="Valid for 10 minutes.">
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]{6}"
                        maxLength={6}
                        autoComplete="one-time-code"
                        className={`${inputCls} min-h-[48px] text-center font-grotesk text-lg font-semibold tabular-nums tracking-[0.35em]`}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="000000"
                        required
                      />
                    </Field>

                    {notice && (
                      <p className="border border-[#9E7B34]/40 bg-[#FAF7F2] px-4 py-3 text-sm text-[#1C1917]">
                        {notice}
                      </p>
                    )}

                    {error && (
                      <p role="alert" className="border border-[#1C1917]/25 bg-[#F4EFEA] px-4 py-3 text-sm font-medium text-[#1C1917]">
                        {error}
                      </p>
                    )}

                    <GoldButton type="submit" disabled={busy} className="w-full cursor-pointer">
                      {busy ? "Verifying..." : "Verify & Continue"}
                    </GoldButton>

                    <button
                      type="button"
                      onClick={() => requestOtp()}
                      disabled={busy || cooldown > 0}
                      className="min-h-[44px] w-full cursor-pointer rounded-sm border border-[#1C1917]/15 bg-white px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1C1917] transition-colors hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend verification code"}
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <form onSubmit={submitAdminLogin} className="mt-6 space-y-4">
                <Field label="Studio Email">
                  <input
                    type="email"
                    autoComplete="email"
                    className={`${inputCls} min-h-[44px]`}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@dikor.in"
                    required
                  />
                </Field>

                <Field label="Password">
                  <input
                    type="password"
                    autoComplete="current-password"
                    className={`${inputCls} min-h-[44px]`}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Enter studio password"
                    required
                  />
                </Field>

                {error && (
                  <p role="alert" className="border border-[#1C1917]/25 bg-[#F4EFEA] px-4 py-3 text-sm font-medium text-[#1C1917]">
                    {error}
                  </p>
                )}

                <GoldButton type="submit" disabled={busy} className="w-full cursor-pointer">
                  {busy ? "Signing in..." : "Sign In to Studio Panel"}
                </GoldButton>
              </form>
            )}
          </div>

          <div className="mt-8 border-t border-[#1C1917]/10 pt-4 text-center">
            {viewMode === "customer" ? (
              <button
                type="button"
                onClick={() => {
                  setViewMode("admin");
                  setError("");
                  setNotice("");
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center px-3 text-xs font-medium text-[#57534E] underline underline-offset-4 transition-colors hover:text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
              >
                Studio Admin? Sign in with password
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setViewMode("customer");
                  setError("");
                  setNotice("");
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center px-3 text-xs font-medium text-[#57534E] underline underline-offset-4 transition-colors hover:text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
              >
                Back to Google &amp; Email Code sign-in
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-screen max-w-7xl items-center justify-center bg-[#FAF7F2] px-5 pt-28">
          <div className="w-full max-w-md border border-[#1C1917]/15 bg-white p-8 text-center text-sm text-[#57534E]">
            Loading DIKOR sign-in...
          </div>
        </div>
      }
    >
      <AuthContent />
    </Suspense>
  );
}
