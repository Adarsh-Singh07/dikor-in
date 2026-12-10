"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GoldButton, Field, inputCls } from "@/components/ui";
import { api, useAuth } from "@/lib/client";

type Mode = "login" | "signup";

export default function AuthPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    setError("");
    try {
      const isEmail = identifier.includes("@");
      const path = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const body =
        mode === "login"
          ? {
              email: isEmail ? identifier : undefined,
              phone: !isEmail ? identifier : undefined,
              password,
            }
          : {
              name,
              email: isEmail ? identifier : undefined,
              phone: !isEmail ? identifier : phone,
              password,
            };

      const data = await api(path, { method: "POST", body: JSON.stringify(body) });
      refresh();
      router.push(data.user.role === "admin" ? "/admin" : "/dashboard");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl items-center justify-center px-5 pb-20 pt-32 md:px-8">
      <div className="grid w-full max-w-4xl overflow-hidden border border-charcoal/15 bg-white md:grid-cols-2">
        {/* Studio side */}
        <div className="hidden flex-col justify-between bg-charcoal p-10 text-cream md:flex">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/dikor-logo-light.svg" alt="DIKOR" className="h-12 w-auto shrink-0 self-start" draggable={false} />
          <div>
            <h2 className="mt-8 font-display text-4xl leading-tight">Track every stage from sculpt to dispatch.</h2>
            <p className="mt-4 text-sm leading-relaxed text-cream/75">
              Sign in to review your 360-degree approval video, clear payments, and download tax invoices.
            </p>
            <div className="mt-6 border border-white/15 bg-charcoal-soft/40 p-4 text-xs text-cream/85">
              <p className="font-semibold text-gold-light">Ordered on WhatsApp or Instagram?</p>
              <p className="mt-1 text-cream/70">
                Sign in or sign up with the same mobile number or email to link your existing orders automatically.
              </p>
            </div>
          </div>
          <p className="text-xs uppercase tracking-[0.22em] text-cream/55">dikor.in · Jalandhar Studio</p>
        </div>

        {/* Form panel */}
        <div className="p-8 md:p-10">
          <h1 className="font-display text-4xl text-charcoal">
            {mode === "login" ? "Sign in" : "Create account"}
          </h1>
          <p className="mt-2 mb-6 text-sm text-charcoal-muted">
            {mode === "login"
              ? "Access your studio dashboard and orders."
              : "Track sculpting progress and approve video proofs."}
          </p>

          <div className="mb-6 grid grid-cols-2 border border-charcoal/15 bg-cream-dark p-1">
            {(["login", "signup"] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError("");
                }}
                className={`min-h-[44px] text-xs font-bold uppercase tracking-[0.16em] transition-colors ${
                  mode === m ? "bg-white text-charcoal border border-charcoal/10" : "text-charcoal-muted"
                }`}
              >
                {m === "login" ? "Sign in" : "Sign up"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === "signup" && (
              <Field label="Full Name">
                <input
                  className={inputCls}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Rohan Verma"
                  required
                />
              </Field>
            )}

            <Field label="Mobile Number or Email">
              <input
                type="text"
                className={inputCls}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="9876543210 or you@example.com"
                required
              />
            </Field>

            {mode === "signup" && identifier.includes("@") && (
              <Field label="WhatsApp Number (Optional)">
                <input
                  type="tel"
                  className={inputCls}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                />
              </Field>
            )}

            <Field label="Password" hint={mode === "signup" ? "Minimum 4 characters." : undefined}>
              <input
                type="password"
                className={inputCls}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                required
              />
            </Field>

            {error && (
              <p className="border-l-2 border-charcoal bg-cream-dark px-4 py-3 text-sm font-medium text-charcoal">
                {error}
              </p>
            )}

            <GoldButton type="submit" disabled={busy} className="w-full">
              {busy ? "Signing in..." : mode === "login" ? "Sign In" : "Create Account"}
            </GoldButton>
          </form>
        </div>
      </div>
    </div>
  );
}
