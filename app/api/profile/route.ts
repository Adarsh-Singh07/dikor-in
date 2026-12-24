import { NextRequest } from "next/server";
import { dikorDB } from "@/lib/db";
import { publicUser } from "@/lib/store";
import { getSessionUser, json, err } from "@/lib/api-lib";
import { hashPassword, verifyPassword } from "@/lib/crypto-auth";
import { revokeSession,signSession, sessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

// GET /api/profile : authenticated customer or admin profile
export async function GET(req: NextRequest) {
  const me = await getSessionUser(req);
  if (!me) return err("Not signed in", 401);

  const user = await dikorDB.getUser(me.id);
  if (!user) return err("Account not found", 404);
  return json({ profile: publicUser(user) });
}

// PATCH /api/profile : update name, phone, city, pincode, address (and email/password for password-enabled admins)
export async function PATCH(req: NextRequest) {
  const me = await getSessionUser(req);
  if (!me) return err("Not signed in", 401);

  const current = await dikorDB.getUser(me.id);
  if (!current) return err("Account not found", 404);

  const body = await req.json().catch(() => ({}));
  const patch: {
    name?: string;
    phone?: string | null;
    city?: string;
    pincode?: string;
    address?: string;
    email?: string;
    password?: string;
  } = {};

  if (typeof body.name === "string") {
    const clean = body.name.trim();
    if (!clean) return err("Display name cannot be empty", 400);
    patch.name = clean.slice(0, 80);
  }
  if (body.phone !== undefined) {
    patch.phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 20) : null;
  }
  if (typeof body.city === "string") {
    patch.city = body.city.trim().slice(0, 80);
  }
  if (typeof body.pincode === "string") {
    const cleanPin = body.pincode.replace(/\D/g, "").slice(0, 6);
    if (cleanPin && cleanPin.length !== 6) {
      return err("Enter a valid 6-digit PIN code or leave blank", 400);
    }
    patch.pincode = cleanPin;
  }
  if (typeof body.address === "string") {
    patch.address = body.address.trim().slice(0, 300);
  }

  // Only allow email change by admin on their own account if unique
  if (typeof body.email === "string" && current.role === "admin") {
    const nextEmail = body.email.trim().toLowerCase();
    if (!nextEmail || !nextEmail.includes("@")) {
      return err("Enter a valid email address", 400);
    }
    if (nextEmail !== (current.email || "").toLowerCase()) {
      if(!body.currentPassword || !current.password || !verifyPassword(String(body.currentPassword),current.password)) return err("Confirm your password to change email.",403);
      const taken = await dikorDB.findUserByEmail(nextEmail);
      if (taken && taken.id !== current.id) {
        return err("That email is already linked to another account", 409);
      }
      patch.email = nextEmail;
    }
  }

  // Optional password update (admin / password users)
  if (typeof body.newPassword === "string" && body.newPassword.length > 0) {
    if (current.role !== "admin") {
      return err("Customers use Email OTP or Google Sign-In without passwords", 403);
    }
    if (body.newPassword.length < 8) {
      return err("New password must be at least 8 characters", 400);
    }
    if (!body.currentPassword || !current.password || !verifyPassword(String(body.currentPassword), current.password)) {
      return err("Current password is incorrect", 401);
    }
    patch.password = hashPassword(body.newPassword);
  }

  const updated = await dikorDB.updateUser(current.id, patch);
  if (!updated) return err("Failed to update profile", 500);

  const profile = publicUser(updated);
  const res = json({ profile });
  if(!patch.password && !patch.email) return res;
  await revokeSession(undefined,current.id);
  const token = await signSession(updated.id, updated.role);
  res.headers.set("Set-Cookie", sessionCookie(token));
  return res;
}
