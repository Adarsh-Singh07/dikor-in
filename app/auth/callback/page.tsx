"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/client";

function CallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refresh } = useAuth();
  const [status, setStatus] = useState("Verifying your Google account with DIKOR...");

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

      // 1. Check URL hash fragment (implicit flow fallback)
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
        setStatus("Exchanging secure sign-in code...");
        const { data: exData, error: exErr } = await supabase.auth.exchangeCodeForSession(code);
        if (exErr) {
          // If auto-detection already exchanged the code in browser, read active Supabase session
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

      setStatus("Signing you into DIKOR...");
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
      const dest = typeof data.redirectTo === "string" && data.redirectTo.startsWith("/")
        ? data.redirectTo
        : "/dashboard";
      window.location.replace(dest);
    };

    void run().catch(() => {
      fail("Could not complete Google sign-in. Please try again.", searchParams.get("next"));
    });

    return () => {
      active = false;
    };
  }, [router, searchParams, refresh]);

  return (
    <div className="mx-auto flex min-h-screen max-w-md items-center justify-center px-5 py-28">
      <div className="w-full rounded-sm border border-[#1C1917]/15 bg-white p-8 text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#9E7B34]">
          DIKOR · A Brand of Qanimo
        </p>
        <h1 className="mt-3 font-display text-2xl text-[#1C1917]">Completing Google Sign-In</h1>
        <p className="mt-2 text-sm text-[#57534E]">{status}</p>
      </div>
    </div>
  );
}

export default function GoogleCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-screen max-w-md items-center justify-center px-5 py-28">
          <div className="w-full rounded-sm border border-[#1C1917]/15 bg-white p-8 text-center">
            <p className="text-sm text-[#57534E]">Completing Google sign-in...</p>
          </div>
        </div>
      }
    >
      <CallbackHandler />
    </Suspense>
  );
}
