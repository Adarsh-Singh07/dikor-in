"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/client";

type Stage = 0 | 1 | 2 | 3;

const STAGE_COPY: Record<Stage, { title: string; detail: string }> = {
  0: { title: "Checking your account", detail: "Confirming your Google sign-in." },
  1: { title: "Verifying session", detail: "Securing your connection with DIKOR." },
  2: { title: "Opening your studio", detail: "Loading your orders and cart." },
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
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refresh } = useAuth();
  const [stage, setStage] = useState<Stage>(0);

  useEffect(() => {
    let active = true;

    const fail = (msg: string, nextParam?: string | null) => {
      if (!active) return;
      const qs = new URLSearchParams();
      qs.set("error", msg);
      if (nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")) {
        qs.set("next", nextParam);
      }
      router.replace(`/auth?${qs.toString()}`);
    };

    const run = async () => {
      let storedNext: string | null = null;
      try {
        storedNext = window.localStorage.getItem("dikor_oauth_next");
        if (storedNext) window.localStorage.removeItem("dikor_oauth_next");
      } catch {
        // ignore
      }
      const explicitNext = searchParams.get("next") || storedNext;
      const urlErr = searchParams.get("error_description") || searchParams.get("error");
      if (urlErr) {
        fail(urlErr, explicitNext);
        return;
      }

      let accessToken = "";

      // 1. Check URL hash fragment (implicit flow)
      if (typeof window !== "undefined" && window.location.hash.includes("access_token=")) {
        const hashParams = new URLSearchParams(window.location.hash.slice(1));
        const hashErr = hashParams.get("error_description") || hashParams.get("error");
        if (hashErr) {
          fail(hashErr, explicitNext);
          return;
        }
        accessToken = hashParams.get("access_token") || "";
      }

      // 2. Check PKCE ?code= in browser where localStorage holds code_verifier
      const code = searchParams.get("code");
      if (!accessToken && code) {
        if (!supabase) {
          fail("Google authentication is not configured.", explicitNext);
          return;
        }
        setStage(1);
        const { data: exData, error: exErr } = await supabase.auth.exchangeCodeForSession(code);
        if (exErr) {
          const { data: sesData } = await supabase.auth.getSession();
          if (sesData?.session?.access_token) {
            accessToken = sesData.session.access_token;
          } else {
            fail(exErr.message || "Google sign-in code expired. Please try again.", explicitNext);
            return;
          }
        } else if (exData?.session?.access_token) {
          accessToken = exData.session.access_token;
        }
      }

      // 3. Final fallback check on Supabase browser session
      if (!accessToken && supabase) {
        const { data: sesData } = await supabase.auth.getSession();
        if (sesData?.session?.access_token) {
          accessToken = sesData.session.access_token;
        }
      }

      if (!accessToken) {
        fail("Missing Google sign-in token. Please try signing in again.", explicitNext);
        return;
      }

      setStage(2);
      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access_token: accessToken, next: explicitNext }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        fail(data.error || "Google account verification failed.", explicitNext);
        return;
      }

      refresh();
      setStage(3);
      const dest =
        typeof data.redirectTo === "string" && data.redirectTo.startsWith("/")
          ? data.redirectTo
          : "/dashboard";
      window.setTimeout(() => {
        if (active) window.location.replace(dest);
      }, 420);
    };

    void run().catch(() => {
      fail("Could not complete Google sign-in. Please try again.", searchParams.get("next"));
    });

    return () => {
      active = false;
    };
  }, [router, searchParams, refresh]);

  return <CallbackCard stage={stage} />;
}

export default function GoogleCallbackPage() {
  return (
    <Suspense fallback={<CallbackCard stage={0} />}>
      <CallbackHandler />
    </Suspense>
  );
}
