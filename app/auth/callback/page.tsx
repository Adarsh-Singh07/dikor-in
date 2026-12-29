"use client";

import { Suspense, useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { returnPath } from "@/lib/oauth-return";

type Stage = 0 | 1 | 2 | 3;

const STAGE_COPY: Record<Stage, { title: string; detail: string }> = {
  0: { title: "Checking your account", detail: "Confirming your Google sign-in." },
  1: { title: "Verifying session", detail: "Securing your connection with DIKOR." },
  2: { title: "Signing you in", detail: "Checking your DIKOR session." },
  3: { title: "You are signed in", detail: "Taking you back now." },
};

function BrandMark({ done }: { done: boolean }) {
  return (
    <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
      {/* Subtle porcelain base ring */}
      <svg
        className="h-20 w-20 -rotate-90"
        viewBox="0 0 80 80"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="40"
          cy="40"
          r="35"
          stroke="rgba(28, 25, 23, 0.1)"
          strokeWidth="2.5"
        />
        {!done ? (
          <motion.circle
            cx="40"
            cy="40"
            r="35"
            stroke="#9E7B34"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="64 156"
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 1.35, ease: "linear" }}
            style={{ transformOrigin: "40px 40px" }}
          />
        ) : (
          <motion.circle
            cx="40"
            cy="40"
            r="35"
            stroke="#9E7B34"
            strokeWidth="2.5"
            initial={{ pathLength: 0.3 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
          />
        )}
      </svg>

      <div className="absolute inset-0 flex items-center justify-center">
        <AnimatePresence mode="wait">
          {done ? (
            <motion.svg
              key="check"
              className="h-7 w-7 text-charcoal"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25 }}
            >
              <motion.path
                d="M5 13l4 4L19 7"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
              />
            </motion.svg>
          ) : (
            <motion.span
              key="monogram"
              className="font-display text-3xl font-semibold tracking-tight text-charcoal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.2 }}
              aria-hidden="true"
            >
              D
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function CallbackCard({ stage }: { stage: Stage }) {
  const copy = STAGE_COPY[stage];
  const progress = stage === 3 ? 100 : (stage + 1) * 28;

  return (
    <MotionConfig reducedMotion="user">
      <main className="flex min-h-[100dvh] w-full items-center justify-center bg-cream px-5 py-16 text-charcoal">
        <motion.section
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="w-full max-w-sm rounded-xl border border-charcoal/10 bg-white px-7 py-10 text-center"
        >
          <BrandMark done={stage === 3} />

          <AnimatePresence mode="wait">
            <motion.div
              key={stage}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="mt-6"
            >
              <h1 className="font-display text-2xl text-charcoal">{copy.title}</h1>
              <p className="mt-2 text-sm text-charcoal-soft">{copy.detail}</p>
            </motion.div>
          </AnimatePresence>

          <div
            className="mx-auto mt-7 h-1 w-40 overflow-hidden rounded-full bg-charcoal/10"
            aria-hidden="true"
          >
            <motion.div
              className="h-full rounded-full bg-gold-dark"
              initial={{ width: "18%" }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.35, ease: "easeOut" }}
            />
          </div>

          <p className="mt-6 text-xs text-charcoal-soft">DIKOR · A Brand of Qanimo</p>
        </motion.section>
      </main>
    </MotionConfig>
  );
}

function CallbackHandler() {
  const [stage, setStage] = useState<Stage>(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(url.hash.slice(1));
    let next = returnPath(url.searchParams.get("next"));

    function fail(error: string) {
      if (signal.aborted) return;
      controller.abort();
      const query = new URLSearchParams({ error, next, stay: "1" });
      window.location.replace("/auth?" + query);
    }

    const timer = window.setTimeout(() => {
      fail("Google sign-in timed out. Please try again or use an email code.");
    }, 20000);

    async function finish() {
      if (signal.aborted) return;
      try {
        const saved = sessionStorage.getItem("dikor_oauth_next");
        sessionStorage.removeItem("dikor_oauth_next");
        if (!url.searchParams.has("next")) next = returnPath(saved);
      } catch { /* Storage is optional. */ }

      // Clear credentials before any asynchronous work. Keep Next's history state.
      window.history.replaceState(window.history.state, "", "/auth/callback");
      if ([hash, url.searchParams].some(p => p.has("error") || p.has("error_description"))) {
        return fail("Google sign-in was cancelled or declined. Please try again.");
      }

      let accessToken = hash.get("access_token");
      const code = url.searchParams.get("code");
      setStage(1);
      if (!accessToken && code && supabase) {
        const { data, error } = await supabase.auth.exchangeCodeForSession(code);
        if (signal.aborted) return;
        if (!error) accessToken = data.session?.access_token ?? null;
      }
      // Never substitute an unrelated session left in storage by a previous account.
      if (!accessToken) return fail("This Google sign-in link has expired. Please sign in again.");

      setStage(2);
      const response = await fetch("/api/auth/google", {
        method: "POST", credentials: "same-origin", cache: "no-store", signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access_token: accessToken, next }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok || !result.user?.id) {
        return fail(result?.error || "Google sign-in failed. Please try again or use an email code.");
      }

      // Do not bounce between /dashboard and /auth when the cookie was not saved.
      const check = await fetch("/api/auth/me", {credentials:"same-origin", cache:"no-store", signal});
      const session = check.ok ? await check.json() : null;
      if (signal.aborted) return;
      if (session?.user?.id !== result.user.id) {
        return fail("Your session wasn’t saved. Allow cookies for dikor.in and try again.");
      }
      setStage(3);
      window.location.replace(returnPath(result.redirectTo, next));
    }

    // React can replay effects on mount. Run only the surviving setup.
    void Promise.resolve().then(finish).catch(() => {
      fail("Could not finish Google sign-in. Please try again or use an email code.");
    }).finally(() => window.clearTimeout(timer));
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  return <CallbackCard stage={stage} />;
}

export default function GoogleCallbackPage() {
  return (
    <Suspense fallback={<CallbackCard stage={0} />}>
      <CallbackHandler />
    </Suspense>
  );
}
