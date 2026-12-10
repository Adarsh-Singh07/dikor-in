# DIKOR Production Overhaul Implementation Plan

> **Goal:** Align `dikor.in` with exact business pricing (`₹2,600` 5-inch / `₹3,300` 6-inch for Dogs & Cats, `Gifting` on WhatsApp, `9–12 days` delivery), remove Kids/AI-slop/leaked demo credentials, add a PIN-code Doorstep Arrival Estimator (`7 days dispatch + courier transit`), add `/testimonials`, complete Resend notifications, and verify active Razorpay (`rzp_test_UA8ZhBeOEUKGz4`) + Supabase schema/auth across desktop & mobile.

## Tasks
1. **Env & DB Hardening (`lib/db.ts`, `lib/auth.ts`, `scripts/setup-db.mjs`, `.env`, `.env.local`, `.env.example`)**
   - Update `.env` & `.env.local` with working Razorpay keys `rzp_test_UA8ZhBeOEUKGz4` / `vxqd624TnvzgCltdB9vSuv9i`.
   - Create `supabase/schema.sql` and `scripts/setup-db.mjs` to bootstrap `users`, `products`, `orders`, `payments`, `invoices` and idempotently seed private `scrypt$`-hashed admin and customer test accounts.
   - Secure session cookie flags (`Secure` in production) and normalize phone matching in `lib/db.ts` and `app/api/auth/login/route.ts`.
   - Remove hardcoded credential hints from `app/api/auth/login/route.ts` and close guest order ID/PII exposure in `app/api/orders/[id]/route.ts`, `approve/route.ts`, `request-changes/route.ts`.

2. **Catalog, Pricing & Delivery Estimator (`lib/catalog.ts`, `lib/types.ts`, `lib/pincode.ts`, `components/DeliveryEstimator.tsx`)**
   - Narrow active public categories strictly to `Dogs`, `Cats`, `Gifting` (removing `Kids`).
   - Fix Dogs & Cats pricing to `5-inch = ₹2,600` and `6-inch = ₹3,300`; set `Gifting` to WhatsApp quote; set studio dispatch to `7 days` and total delivery window to `9–12 days`.
   - Implement `estimateDeliveryByPincode(pincode)` in `lib/pincode.ts` and `<DeliveryEstimator />` UI.

3. **Resend Email Notification Service (`lib/email.ts`, API route triggers)**
   - Implement clean non-slop DIKOR HTML email notifications for order confirmation, advance/balance Razorpay receipts, 360° approval video ready, dispatch tracking, delivery invoice, and OTP dispatch.
   - Wire into `POST /api/orders`, `POST /api/verify-payment`, and `PATCH /api/orders/[id]`.

4. **UI, Testimonials Page & Kill-AI-Slop Cleanup**
   - Create `app/testimonials/page.tsx` and wire into `Navbar.tsx` and `Footer.tsx`.
   - Remove demo credential box and `<DemoBadge />` from `app/auth/page.tsx`, `app/dashboard/page.tsx`, `app/dashboard/new/page.tsx`, `components/ui.tsx`.
   - Refine `app/page.tsx`, `app/gallery/page.tsx`, `app/how-it-works/page.tsx`, `app/order/page.tsx`, `components/OrderBuilder.tsx`, `components/DesignShowcase.tsx`, `components/PhotoGuide.tsx`, `app/invoice/[id]/page.tsx`, and `components/AdminDashboardView.tsx` to strip AI slop, show visual 5" vs 6" scale & craft stages, and integrate `<DeliveryEstimator />`.

5. **Verification**
   - Re-run `kill-ai-slop` scanner, `npx tsc --noEmit`, `npm run lint`, and `node tests/razorpay-verify.mjs`.
   - Verify desktop (`1280×800`) and mobile (`390×844`) UI + customer/admin login flows in browser.
