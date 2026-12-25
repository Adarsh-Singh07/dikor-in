# DIKOR

Pet miniature storefront and studio console for dikor.in. Runs on Node 24, Next.js 16 and PostgreSQL.

## Local verification

Run `npm ci`, `npm test`, `npm run lint` and `npm run build`. Use `npm run dev` for development. Use an isolated project for QA. For offline UI tests only, leave both database URLs empty and set `DIKOR_LOCAL_TEST=1` with a disposable `DIKOR_ADMIN_EMAIL` and `DIKOR_ADMIN_PASS`. This fixture is disabled on Vercel. It cannot process real payments or private uploads.

## Deployment

- Apply the SQL migrations once before deploying. The server uses `DATABASE_URL` or `DIRECT_URL` with access to the private schema. Keep private tables outside the Data API. Moving to server sessions requires a fresh login.
- Set `RESEND_API_KEY` and a verified `RESEND_FROM_EMAIL`. Studio sign-in requires the password and emailed code. Verify delivery to the actual admin before accepting orders.
- Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and server-only `SUPABASE_SERVICE_ROLE_KEY`. New references use the private dikor-order-media bucket. Verify one upload and owner/admin viewing. Legacy public URLs require a separate migration with a backup before retiring old objects.
- Keep Razorpay in test mode until end-to-end confirmation. Set matching `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and a separate `RAZORPAY_WEBHOOK_SECRET`. Subscribe https://dikor.in/api/razorpay/webhook to payment.captured, order.paid and refund.processed. Set `CRON_SECRET` for scheduled reconciliation and cleanup. Check a test capture, receipt and refund before switching credentials.
- Admin catalogue edits control variant prices. Homepage pricing uses the lowest positive active option. Custom quote items defer payment.
- Order stages are order received, full payment, printing and painting, shipped and delivered. Pre-dispatch conversations happen on WhatsApp. Legacy column names remain for existing accounting records. Confirm manual payment only after verifying funds. The transaction fields are optional.
- Instagram images in public/studio use the original reel identifiers. The review widget shows selected attributed Google excerpts by default. Optional server-only GOOGLE_PLACES_API_KEY enables live Place Details (New) on Google review views. Restrict the key to Places API (New) and set a usage quota before enabling billable requests. No key is needed for the curated view.
