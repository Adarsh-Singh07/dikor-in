"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, LockKeyhole } from "lucide-react";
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
  const { me, loading: authLoading, refresh } = useAuth();

  const nextUrl = sanitizeNext(searchParams.get("next"));
  const initialError = searchParams.get("error") || "";
  const staySignedInView = searchParams.get("stay") === "1";

  const initialMode =
    searchParams.get("mode") === "admin" || nextUrl === "/admin" || nextUrl.startsWith("/admin/")
      ? "admin"
      : "customer";
  const [viewMode, setViewMode] = useState<ViewMode>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [challenge,setChallenge]=useState(false);
  const [studioCode,setStudioCode]=useState("");
  const [studioEmail, setStudioEmail] = useState("");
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
    if (!authLoading && me && !staySignedInView) {
      const target = nextUrl || (me.role === "admin" ? "/admin" : "/dashboard");
      router.replace(target);
    }
  }, [authLoading, me, nextUrl, staySignedInView, router]);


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
      setError("Google sign-in is unavailable right now. Use your email code below.");
      return;
    }

    setGoogleBusy(true);
    try {
      const targetNext = nextUrl || "/dashboard";
      try {
        window.localStorage.setItem("dikor_oauth_next", targetNext);
      } catch {
        // ignore
      }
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
      setNotice(`6-digit code sent to ${cleanEmail}.`);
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
      const data = await api<{ challenge?:boolean; user: { role: "customer" | "admin" } }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: studioEmail.trim().toLowerCase(),
          password: adminPassword,
          code: challenge ? studioCode : undefined,
        }),
      });
      if (data.challenge) {setChallenge(true);setShowPassword(false);return;}
      setAdminPassword("");setStudioCode("");await refresh();
      const destination = nextUrl || (data.user.role === "admin" ? "/admin" : "/dashboard");
      router.push(destination);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  if (!authLoading && me) {
    const dashHref = me.role === "admin" ? "/admin" : "/dashboard";
    const dashLabel = me.role === "admin" ? "Open Studio Panel" : "Go to My Orders";
    return (
      <div className="mx-auto flex min-h-screen max-w-lg items-center justify-center bg-[#FAF7F2] px-4 pb-16 pt-28">
        <div className="w-full space-y-5 rounded-sm border border-[#1C1917]/15 bg-white p-7 text-center sm:p-9">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#9E7B34]">
            Active DIKOR Session
          </p>
          <h1 className="font-display text-3xl text-[#1C1917]">Signed in as {me.name || me.email}</h1>
          <p className="text-sm text-[#57534E]">
            {me.email} · {me.role === "admin" ? "Studio Admin" : "Customer Account"}
          </p>
          <div className="flex flex-col gap-2.5 pt-2">
            <Link
              href={nextUrl || dashHref}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm bg-[#1C1917] px-6 py-3 text-xs font-bold uppercase tracking-[0.14em] text-[#FAF5EC] transition hover:bg-black"
            >
              {dashLabel}
            </Link>
            {me.role !== "admin" && (
              <Link
                href="/order"
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-[#1C1917]/20 bg-white px-6 py-3 text-xs font-bold uppercase tracking-[0.14em] text-[#1C1917] transition hover:border-[#1C1917]"
              >
                Order Yours
              </Link>
            )}
            <Link
              href="/profile"
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-[#1C1917]/20 bg-[#FAF7F2] px-6 py-3 text-xs font-bold uppercase tracking-[0.14em] text-[#1C1917] transition hover:border-[#1C1917]"
            >
              Edit Profile
            </Link>
            <button
              type="button"
              onClick={async () => {
                await api("/api/auth/logout", { method: "POST" }).catch(() => {});
      setAdminPassword("");setStudioCode("");await refresh();
              }}
              className="mt-1 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-sm text-xs font-semibold uppercase tracking-wider text-[#7D2B33] hover:underline"
            >
              Sign out &amp; switch account
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (viewMode === "admin") {
    return (
      <div className="auth-shell flex min-h-[100dvh] items-center justify-center px-4">
        <div className="w-full max-w-[25rem] rounded-2xl border border-charcoal/10 bg-white p-5 shadow-card sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-gold-dark">
            <LockKeyhole size={15} aria-hidden /> DIKOR Studio
          </div>
          <h1 className="mt-2 font-display text-3xl">Admin sign in</h1>
          <form onSubmit={submitAdminLogin} className="mt-5 space-y-4" aria-busy={busy}>
            {challenge ? <div className="space-y-3">
              <p className="text-sm">Check your studio email for a six-digit code. It expires in five minutes.</p>
              <Field label="Verification code">
                <input autoFocus name="studio-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" className={inputCls}
                  value={studioCode} onChange={e=>setStudioCode(e.target.value.replace(/\D/g,""))} required />
              </Field>
              <button type="button" className="min-h-11 text-sm underline" onClick={()=>{setChallenge(false);setStudioCode("");setError("");}}>Back to password</button>
            </div> : <>
            <Field label="Studio email">
              <input
                type="email"
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                className={inputCls}
                value={studioEmail}
                onChange={(e) => setStudioEmail(e.target.value)}
                required
              />
            </Field>
            <div>
              <label
                htmlFor="studio-password"
                className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.18em] text-charcoal-soft"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="studio-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  className={`${inputCls} !pr-12`}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((shown) => !shown)}
                  className="absolute inset-y-0 right-0 grid w-11 place-items-center text-charcoal-soft hover:text-charcoal"
                >
                  {showPassword ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
                </button>
              </div>
            </div>
            </>}
            {error && (
              <p role="alert" className="break-words rounded-lg bg-blush px-3 py-2 text-sm text-[#7D2B33]">
                {error}
              </p>
            )}
            <GoldButton type="submit" disabled={busy} className="w-full">
              {busy ? "Please wait…" : challenge ? "Verify and sign in" : "Send sign-in code"}
            </GoldButton>
          </form>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setChallenge(false);setStudioCode("");setAdminPassword("");
              setShowPassword(false);
              setViewMode("customer");
              setError("");
              setNotice("");
            }}
            className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-charcoal-soft hover:underline"
          >
            <ArrowLeft size={15} aria-hidden /> Customer sign in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-shell mx-auto flex min-h-[100dvh] max-w-7xl items-center justify-center px-4 sm:px-6 md:px-8">
      <div className="grid w-full max-w-md overflow-hidden rounded-2xl border md:max-w-4xl border-[#1C1917]/15 bg-white md:grid-cols-2">
        {/* Studio side */}
        <div className="hidden flex-col justify-between bg-[#2A2320] p-8 text-[#FAF5EC] md:flex lg:p-10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/dikor-mark.png"
            alt="DIKOR"
            width={48}
            height={48}
            className="h-12 w-12 shrink-0 rounded-md object-cover ring-1 ring-[#FAF5EC]/20"
            draggable={false}
          />

          <div className="my-6">
            <h2 className="font-display text-3xl leading-tight text-[#FAF5EC] lg:text-4xl">
              Sculpted. Verified. Delivered.
            </h2>
            <div className="mt-6 overflow-hidden rounded-sm border border-[#FAF5EC]/15 bg-[#F3ECE1] p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/pets-group.webp"
                alt="Completed DIKOR custom pet miniatures"
                width={1920}
                height={1280}
                loading="eager"
                className="max-h-52 w-full object-contain"
                draggable={false}
              />
            </div>
          </div>

          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E9CE7A]">
            DIKOR · A Brand of Qanimo
          </p>
        </div>

        {/* Form panel */}
        <div className="flex min-w-0 flex-col justify-center p-5 sm:p-7 md:p-8">
          <h1 className="font-display text-3xl text-charcoal sm:text-4xl">Sign in</h1>
          <div className="mt-5">
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleBusy || busy}
                className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-3 rounded-sm border border-[#1C1917]/20 bg-white px-2 py-3 text-sm font-semibold text-[#1C1917] transition-colors hover:border-[#1C1917] hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6510] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <GoogleGlyph />
                <span>{googleBusy ? "Connecting to Google..." : "Continue with Google"}</span>
              </button>

              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-[#1C1917]/15" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#57534E]">or</span>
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
                    <p className="rounded-sm border border-[#9E7B34]/40 bg-[#FAF7F2] px-4 py-3 text-sm text-[#1C1917]">
                      {notice}
                    </p>
                  )}

                  {error && (
                    <p
                      role="alert"
                      className="rounded-sm border border-[#934F5B]/40 bg-[#F4EFEA] px-4 py-3 text-sm font-medium text-[#1C1917]"
                    >
                      {error}
                    </p>
                  )}

                  <GoldButton type="submit" disabled={busy || googleBusy} className="w-full cursor-pointer">
                    {busy ? "Sending Code..." : "Send email code"}
                  </GoldButton>
                </form>
              ) : (
                <form onSubmit={verifyOtp} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#1C1917]/10 bg-[#FAF7F2] px-4 py-2 text-xs text-[#1C1917]">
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
                      className="min-h-[44px] cursor-pointer px-2 font-semibold text-[#7C6510] underline underline-offset-4 hover:text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6510]"
                    >
                      Change email
                    </button>
                  </div>

                  <Field label="6-Digit Verification Code">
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
                    <p className="rounded-sm border border-[#9E7B34]/40 bg-[#FAF7F2] px-4 py-3 text-sm text-[#1C1917]">
                      {notice}
                    </p>
                  )}

                  {error && (
                    <p
                      role="alert"
                      className="rounded-sm border border-[#934F5B]/40 bg-[#F4EFEA] px-4 py-3 text-sm font-medium text-[#1C1917]"
                    >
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
                    className="min-h-[44px] w-full cursor-pointer rounded-sm border border-[#1C1917]/15 bg-white px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1C1917] transition-colors hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6510] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend verification code"}
                  </button>
                </form>
              )}

              <div className="flex flex-wrap items-center justify-center gap-x-1.5 text-xs text-[#57534E]">
                <span>By continuing, you agree to our</span>
                <Link
                  href="/terms-and-conditions"
                  className="inline-flex min-h-[44px] cursor-pointer items-center font-medium text-[#1C1917] underline underline-offset-4 hover:text-[#934F5B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6510]"
                >
                  Terms
                </Link>
                <span>&amp;</span>
                <Link
                  href="/privacy-policy"
                  className="inline-flex min-h-[44px] cursor-pointer items-center font-medium text-[#1C1917] underline underline-offset-4 hover:text-[#934F5B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6510]"
                >
                  Privacy Policy
                </Link>
              </div>
            </div>
          </div>
          <div className="mt-3 border-t border-charcoal/10 pt-1 text-center">
            <button
              type="button"
              disabled={googleBusy || busy}
              onClick={() => {
                setViewMode("admin");
                setError("");
                setNotice("");
              }}
              className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-charcoal-soft underline underline-offset-4 hover:text-charcoal"
            >
              <LockKeyhole size={14} aria-hidden /> Studio admin login
            </button>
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
          <div className="w-full max-w-md border border-[#1C1917]/15 bg-white p-8 text-center">
            <h1 className="font-display text-2xl text-[#1C1917]">Sign in to DIKOR</h1>
            <p className="mt-2 text-sm text-[#57534E]">Loading DIKOR sign-in...</p>
          </div>
        </div>
      }
    >
      <AuthContent />
    </Suspense>
  );
}
