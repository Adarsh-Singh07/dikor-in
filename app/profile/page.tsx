"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, useAuth } from "@/lib/client";
import { Field, GhostButton, GoldButton, SectionHeading, inputCls } from "@/components/ui";
import { estimateDeliveryByPincode } from "@/lib/pincode";

export default function ProfilePage() {
  const { me, loading: authLoading, refresh } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");
  const [address, setAddress] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if(!me)return;
    let active = true;
    (async () => {
      try {
        const d = await api<{
          profile: {
            name: string;
            email: string | null;
            phone: string | null;
            city?: string;
            pincode?: string;
            address?: string;
          };
        }>("/api/profile");
        if (!active) return;
        setName(d.profile.name || "");
        setEmail(d.profile.email || "");
        setPhone(d.profile.phone || "");
        setCity(d.profile.city || "");
        setPincode(d.profile.pincode || "");
        setAddress(d.profile.address || "");
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Could not load profile");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [authLoading, me]);

  const pinEstimate = estimateDeliveryByPincode(pincode);
  const isAdmin = me?.role === "admin";

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload: Record<string, string> = {
        name,
        phone,
        city,
        pincode,
        address,
      };
      if (isAdmin && email.trim()) {
        payload.currentPassword = currentPassword;
        payload.email = email.trim();
      }
      if (isAdmin && newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }
      const d = await api<{
        profile: {
          name: string;
          email: string | null;
          phone: string | null;
          city?: string;
          pincode?: string;
          address?: string;
        };
      }>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setName(d.profile.name || "");
      setEmail(d.profile.email || "");
      setPhone(d.profile.phone || "");
      setCity(d.profile.city || "");
      setPincode(d.profile.pincode || "");
      setAddress(d.profile.address || "");
      setCurrentPassword("");
      setNewPassword("");
      refresh();
      setNotice("Profile updated and saved for future orders.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save profile");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || (me && loading)) {
    return (
      <div className="mx-auto max-w-3xl px-5 pb-28 pt-36 text-center text-sm text-charcoal-muted">
        Loading your profile...
      </div>
    );
  }

  if (!me) {
    return (
      <div className="mx-auto max-w-xl px-5 pb-28 pt-36 text-center">
        <SectionHeading
          align="center"
          eyebrow="DIKOR Account"
          title="Sign in to manage your profile"
          sub="Save your delivery phone, city, and PIN code for one-click ordering."
        />
        <Link
          href="/auth?next=%2Fprofile"
          className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-charcoal px-8 py-3 text-xs font-bold uppercase tracking-[0.14em] text-cream hover:bg-black"
        >
          Sign in to DIKOR
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-5 pb-28 pt-32 md:px-8">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-charcoal/15 pb-5">
        <div>
          <h1 className="font-display text-3xl text-charcoal sm:text-4xl">
            {isAdmin ? "Studio Admin Profile" : "Account & Delivery Details"}
          </h1>
          <p className="mt-1 text-sm text-charcoal-muted">
            {isAdmin
              ? "Manage studio display name, email, and admin password."
              : "Saved details pre-fill whenever you order."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href={isAdmin ? "/admin" : "/dashboard"}
            className="inline-flex min-h-[44px] items-center rounded-md border border-charcoal/20 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wider text-charcoal transition-colors duration-150 hover:border-charcoal"
          >
            {isAdmin ? "Studio Panel" : "My Orders"}
          </Link>
          {!isAdmin && (
            <Link
              href="/order"
              className="inline-flex min-h-[44px] items-center rounded-md bg-charcoal px-5 py-2 text-xs font-semibold uppercase tracking-wider text-cream transition-colors duration-150 hover:bg-black"
            >
              Order Yours
            </Link>
          )}
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="mb-6 flex items-center justify-between gap-4 rounded-sm border border-[#1D4E32]/25 bg-[#EFF5F0] px-4 py-3 text-sm font-medium text-[#1D4E32]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="min-h-[44px] px-2 text-xs font-bold uppercase tracking-wider underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-center justify-between gap-4 rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-4 py-3 text-sm font-medium text-[#7D2B33]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="min-h-[44px] px-2 text-xs font-bold uppercase tracking-wider underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6 rounded-sm border border-charcoal/15 bg-white p-6 md:p-8">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Full Name *">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputCls}
              placeholder="Your full name"
              maxLength={80}
            />
          </Field>

          <Field
            label="Email Address"
            hint={isAdmin ? "Confirm current password below to change email" : "Linked to your Google or Email OTP sign-in"}
          >
            <input
              type="email"
              value={email}
              disabled={!isAdmin}
              onChange={(e) => setEmail(e.target.value)}
              className={`${inputCls} ${!isAdmin ? "bg-cream/60 text-charcoal-muted" : ""}`}
            />
          </Field>
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="WhatsApp / Phone">
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputCls}
              placeholder="10-digit number"
              maxLength={20}
            />
          </Field>
          <Field label="City">
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className={inputCls}
              placeholder="e.g. Mumbai"
              maxLength={80}
            />
          </Field>
          <Field label="6-Digit PIN Code">
            <input
              type="text"
              inputMode="numeric"
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className={inputCls}
              placeholder="e.g. 400001"
              maxLength={6}
            />
          </Field>
        </div>

        {pinEstimate && (
          <p className="rounded-sm border border-charcoal/10 bg-cream/70 px-4 py-2.5 text-xs text-charcoal">
            Delivery Zone ({pinEstimate.pincode}): <strong>{pinEstimate.regionLabel}</strong> ({pinEstimate.totalMinDays}-{pinEstimate.totalMaxDays} days typical doorstep arrival).
          </p>
        )}

        <Field label="Saved Delivery Address">
          <textarea
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className={`${inputCls} min-h-24`}
            placeholder="House/flat no., street, landmark, state"
            maxLength={300}
          />
        </Field>

        {isAdmin && (
          <div className="border-t border-charcoal/15 pt-6">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-rosegold-dark">
              Change Studio Admin Password (Optional)
            </p>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <Field label="Current Password">
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className={inputCls}
                  placeholder="Enter current password"
                />
              </Field>
              <Field label="New Password" hint="Minimum 8 characters">
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={inputCls}
                  placeholder="Leave blank to keep existing"
                />
              </Field>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-charcoal/10 pt-5">
          <GhostButton type="button" onClick={() => window.history.back()}>
            Back
          </GhostButton>
          <GoldButton type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Profile"}
          </GoldButton>
        </div>
      </form>
    </div>
  );
}
