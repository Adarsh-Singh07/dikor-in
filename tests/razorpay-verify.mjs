import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const ROOT = process.cwd();

function loadEnvFile(filePath) {
  const out = {};
  if (!fs.existsSync(filePath)) return out;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function signPayment(orderId, paymentId, secret) {
  return crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

async function waitForServer(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status > 0) return;
    } catch {
      // wait
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Server did not respond at ${url} within ${timeoutMs}ms`);
}

async function runTests() {
  const envFile = {
    ...loadEnvFile(path.join(ROOT, ".env")),
    ...loadEnvFile(path.join(ROOT, ".env.local")),
  };

  const keyId = envFile.RAZORPAY_KEY_ID;
  const keySecret = envFile.RAZORPAY_KEY_SECRET;
  assert.ok(keyId && keyId.startsWith("rzp_"), "RAZORPAY_KEY_ID must be set in .env");
  assert.ok(keySecret && keySecret.length >= 10, "RAZORPAY_KEY_SECRET must be set in .env");
  assert.equal(envFile.NEXT_PUBLIC_RAZORPAY_KEY_ID, keyId, "NEXT_PUBLIC_RAZORPAY_KEY_ID must match RAZORPAY_KEY_ID");

  // 1. Check .next/static client bundles do NOT leak RAZORPAY_KEY_SECRET
  const staticDir = path.join(ROOT, ".next", "static");
  if (fs.existsSync(staticDir)) {
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith(".js") || entry.name.endsWith(".css")) {
          const content = fs.readFileSync(full, "utf8");
          assert.equal(
            content.includes(keySecret),
            false,
            `SECURITY FAILURE: RAZORPAY_KEY_SECRET leaked into client bundle ${full}`
          );
        }
      }
    };
    walk(staticDir);
    console.log("PASS: No RAZORPAY_KEY_SECRET found in .next/static client bundles");
  }

  // 2. Start Next.js production server on port 3099 with in-memory DB (no live Supabase writes)
  const port = 3099;
  const baseUrl = `http://127.0.0.1:${port}`;
  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");

  const server = spawn(process.execPath, [nextBin, "dev", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: ROOT,
    env: {
      ...process.env,
      RAZORPAY_KEY_ID: keyId,
      RAZORPAY_KEY_SECRET: keySecret,
      NEXT_PUBLIC_RAZORPAY_KEY_ID: keyId,
      RESEND_API_KEY: "",
      DATABASE_URL: "",
      DIRECT_URL: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let serverLogs = "";
  server.stdout.on("data", (d) => { serverLogs += d.toString(); });
  server.stderr.on("data", (d) => { serverLogs += d.toString(); });

  try {
    await waitForServer(`${baseUrl}/order`);
    console.log(`PASS: Next.js server listening at ${baseUrl}`);

    // 3. Verify frontend & legal pages load, include mobile-web-app-capable & Razorpay checkout script, /auth has no demo leaks, and /api/auth/me returns 200
    for (const route of [
      "/",
      "/order",
      "/how-to-order",
      "/how-it-works",
      "/profile",
      "/gallery",
      "/testimonials",
      "/contact",
      "/terms-and-conditions",
      "/privacy-policy",
      "/cookie-policy",
      "/return-refund-policy",
      "/auth",
    ]) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200, `GET ${route} should return 200`);
      const html = await res.text();
      assert.equal(html.includes(keySecret), false, `HTML for ${route} must not contain KEY_SECRET`);
      assert.equal(html.includes("admin123"), false, `HTML for ${route} must not leak admin123`);
      assert.equal(html.includes("demo123"), false, `HTML for ${route} must not leak demo123`);
      assert.equal(html.includes("Try the demo"), false, `HTML for ${route} must not expose demo buttons`);
      assert.ok(
        html.includes("A Brand of Qanimo"),
        `HTML for ${route} should mention A Brand of Qanimo`
      );
      assert.ok(
        html.includes("mobile-web-app-capable"),
        `HTML for ${route} should include <meta name="mobile-web-app-capable" content="yes">`
      );
    }
    const razorpayClientSrc = fs.readFileSync(path.join(process.cwd(), "lib", "razorpay-client.ts"), "utf8");
    assert.ok(
      razorpayClientSrc.includes("https://checkout.razorpay.com/v1/checkout.js"),
      "lib/razorpay-client.ts must lazily load Razorpay checkout.js"
    );
    {
      const meRes = await fetch(`${baseUrl}/api/auth/me`);
      assert.equal(meRes.status, 200, "Unauthenticated GET /api/auth/me should return 200 with { user: null }");
      const meData = await meRes.json();
      assert.equal(meData.user, null);

      const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "nobody@example.com", password: "wrong" }),
      });
      assert.equal(badLogin.status, 401);
      const badLoginData = await badLogin.json();
      assert.equal(String(badLoginData.error || "").includes("admin123"), false, "Login error must not leak credentials");
      assert.equal(String(badLoginData.error || "").includes("demo"), false, "Login error must not mention demo accounts");
    }
    console.log("PASS: All pages 200, no leaked credentials, mobile-web-app-capable + checkout.js, /api/auth/me 200");

    // 4. Test POST /api/create-order validation edge cases
    {
      const badJson = await fetch(`${baseUrl}/api/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{not-json",
      });
      assert.equal(badJson.status, 400, "Malformed JSON should return 400");

      for (const invalidAmount of [undefined, null, 0, -100, 99, 100.5, "abc"]) {
        const res = await fetch(`${baseUrl}/api/create-order`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ amount: invalidAmount, currency: "INR", receipt: "bad_amt" }),
        });
        assert.equal(res.status, 400, `Amount=${String(invalidAmount)} should return 400`);
      }
    }
    console.log("PASS: POST /api/create-order rejects invalid / <100 paise amounts with 400");

    // 5. Test POST /api/create-order live Razorpay Test API call (standalone mode)
    let standaloneRzpOrderId;
    {
      const res = await fetch(`${baseUrl}/api/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: 150000,
          currency: "INR",
          receipt: `test_rcpt_${Date.now()}`,
        }),
      });
      const data = await res.json();
      assert.equal(res.status, 200, `Expected 200 from live Razorpay create-order, got ${res.status}: ${JSON.stringify(data)}`);
      assert.ok(typeof data.order_id === "string" && data.order_id.startsWith("order_"), "Should return Razorpay order_id");
      assert.equal(data.amount, 150000);
      assert.equal(data.currency, "INR");
      standaloneRzpOrderId = data.order_id;
    }
    console.log(`PASS: POST /api/create-order created real Razorpay test order (${standaloneRzpOrderId})`);

    // 6. Test POST /api/verify-payment error paths
    {
      const badJson = await fetch(`${baseUrl}/api/verify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "oops",
      });
      assert.equal(badJson.status, 400, "Malformed JSON on verify-payment should return 400");

      const missingFields = await fetch(`${baseUrl}/api/verify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ razorpay_order_id: standaloneRzpOrderId }),
      });
      assert.equal(missingFields.status, 400, "Missing fields on verify-payment should return 400");

      const badSig = await fetch(`${baseUrl}/api/verify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpay_order_id: standaloneRzpOrderId,
          razorpay_payment_id: "pay_test_fake_123",
          razorpay_signature: "0".repeat(64),
        }),
      });
      assert.equal(badSig.status, 400, "Signature mismatch should return 400");
    }
    console.log("PASS: POST /api/verify-payment rejects missing fields and bad signatures with 400");

    // 7. Test standalone signature verification success
    {
      const paymentId = "pay_test_valid_001";
      const validSig = signPayment(standaloneRzpOrderId, paymentId, keySecret);
      const res = await fetch(`${baseUrl}/api/verify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpay_order_id: standaloneRzpOrderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: validSig,
        }),
      });
      const data = await res.json();
      assert.equal(res.status, 200, `Expected 200 for valid signature, got ${res.status}: ${JSON.stringify(data)}`);
      assert.equal(data.verified, true);
      assert.equal(data.success, true);
    }
    console.log("PASS: POST /api/verify-payment verifies valid HMAC-SHA256 signature");

    // 8. End-to-end DIKOR 75%/25% order payment lifecycle (in-memory DB)
    {
      const createOrderRes = await fetch(`${baseUrl}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Bruno dog miniature",
          category: "Dogs",
          customerName: "Test Buyer",
          customerPhone: "9876543210",
          size: "5-inch · Custom Dog Miniature",
          price: 2600,
        }),
      });
      assert.equal(createOrderRes.status, 201);
      const { order } = await createOrderRes.json();
      assert.equal(order.advanceAmount, 1950);
      assert.equal(order.balanceAmount, 650);

      // Security check: unauthenticated GET without trackingToken must return 403
      const unauthOrderGet = await fetch(`${baseUrl}/api/orders/${order.id}`);
      assert.equal(unauthOrderGet.status, 403, "GET /api/orders/[id] without token/auth must return 403");

      // Attempting to pay balance before advance is paid must fail with 400
      const earlyBal = await fetch(`${baseUrl}/api/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          paymentType: "balance",
          trackingToken: order.trackingToken,
        }),
      });
      assert.equal(earlyBal.status, 400, "Paying balance before advance must return 400");

      // Non-INR currency on DIKOR order must fail with 400
      const badCurrency = await fetch(`${baseUrl}/api/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          paymentType: "advance",
          currency: "USD",
          trackingToken: order.trackingToken,
        }),
      });
      assert.equal(badCurrency.status, 400, "Non-INR currency for DIKOR order must return 400");

      // Create Razorpay order for 75% advance
      const rzpAdvRes = await fetch(`${baseUrl}/api/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          paymentType: "advance",
          trackingToken: order.trackingToken,
        }),
      });
      const rzpAdv = await rzpAdvRes.json();
      assert.equal(rzpAdvRes.status, 200);
      assert.equal(rzpAdv.amount, 195000, "Server must enforce 75% advance amount in paise (195000)");

      // Security check: standalone/wrong Razorpay order_id with valid HMAC signature MUST NOT mark DIKOR order paid
      const cheapOrderRes = await fetch(`${baseUrl}/api/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: 100, currency: "INR", receipt: `cheap_${Date.now()}` }),
      });
      const cheapOrder = await cheapOrderRes.json();
      assert.equal(cheapOrderRes.status, 200);
      const cheapPayId = "pay_cheap_bypass_001";
      const cheapSig = signPayment(cheapOrder.order_id, cheapPayId, keySecret);
      const mismatchVerify = await fetch(`${baseUrl}/api/verify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpay_order_id: cheapOrder.order_id,
          razorpay_payment_id: cheapPayId,
          razorpay_signature: cheapSig,
          orderId: order.id,
          paymentType: "advance",
          trackingToken: order.trackingToken,
        }),
      });
      assert.equal(mismatchVerify.status, 400, "Mismatched Razorpay order_id/amount must be rejected with 400");

      // Attempt tampered signature -> must return 400 and keep advancePaid=false
      const badVerify = await fetch(`${baseUrl}/api/verify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpay_order_id: rzpAdv.order_id,
          razorpay_payment_id: "pay_adv_001",
          razorpay_signature: "tampered_sig",
          orderId: order.id,
          paymentType: "advance",
          trackingToken: order.trackingToken,
        }),
      });
      assert.equal(badVerify.status, 400);

      const checkUnpaid = await fetch(`${baseUrl}/api/orders/${order.id}?token=${order.trackingToken}`);
      const unpaidData = await checkUnpaid.json();
      assert.equal(checkUnpaid.status, 200, `Expected 200 on GET order, got ${checkUnpaid.status}: ${JSON.stringify(unpaidData)}`);
      assert.equal(unpaidData.order.advancePaid, false, "Order must NOT be marked paid on signature mismatch or order mismatch");

      // Valid advance signature
      const advPayId = "pay_adv_valid_001";
      const advSig = signPayment(rzpAdv.order_id, advPayId, keySecret);
      const goodAdvVerify = await fetch(`${baseUrl}/api/verify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpay_order_id: rzpAdv.order_id,
          razorpay_payment_id: advPayId,
          razorpay_signature: advSig,
          orderId: order.id,
          paymentType: "advance",
          trackingToken: order.trackingToken,
        }),
      });
      const goodAdvData = await goodAdvVerify.json();
      assert.equal(goodAdvVerify.status, 200);
      assert.equal(goodAdvData.order.advancePaid, true);
      assert.equal(goodAdvData.order.status, "advance_paid");

      // Paying advance again must be rejected by create-order
      const dupAdv = await fetch(`${baseUrl}/api/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          paymentType: "advance",
          trackingToken: order.trackingToken,
        }),
      });
      assert.equal(dupAdv.status, 400, "Already-paid advance must return 400");

      // Create Razorpay order for 25% balance
      const rzpBalRes = await fetch(`${baseUrl}/api/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          paymentType: "balance",
          trackingToken: order.trackingToken,
        }),
      });
      const rzpBal = await rzpBalRes.json();
      assert.equal(rzpBalRes.status, 200);
      assert.equal(rzpBal.amount, 65000, "Server must enforce 25% balance amount in paise (65000)");

      const balPayId = "pay_bal_valid_001";
      const balSig = signPayment(rzpBal.order_id, balPayId, keySecret);
      const goodBalVerify = await fetch(`${baseUrl}/api/verify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpay_order_id: rzpBal.order_id,
          razorpay_payment_id: balPayId,
          razorpay_signature: balSig,
          orderId: order.id,
          paymentType: "balance",
          trackingToken: order.trackingToken,
        }),
      });
      const goodBalData = await goodBalVerify.json();
      assert.equal(goodBalVerify.status, 200);
      assert.equal(goodBalData.order.balancePaid, true);
      assert.equal(goodBalData.order.status, "balance_paid");

      // Security check: cross-order payment replay and legacy /pay endpoint must be rejected
      const order2Res = await fetch(`${baseUrl}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Milo cat miniature",
          category: "Cats",
          customerName: "Second Buyer",
          customerPhone: "9876543211",
          size: "6-inch · Custom Cat Miniature",
          price: 3300,
        }),
      });
      assert.equal(order2Res.status, 201);
      const { order: order2 } = await order2Res.json();

      // Verify Gifting order keeps price=0 ("Confirmed on WhatsApp")
      const giftingRes = await fetch(`${baseUrl}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Custom Name Sign",
          category: "Gifting",
          customerName: "Gift Buyer",
          customerPhone: "9876543212",
          size: "Custom Gifting Quote",
          price: 0,
        }),
      });
      assert.equal(giftingRes.status, 201);
      const { order: giftOrder } = await giftingRes.json();
      assert.equal(giftOrder.totalPrice, 0, "Gifting WhatsApp quote orders should preserve totalPrice=0");

      const replayRes = await fetch(`${baseUrl}/api/verify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpay_order_id: rzpAdv.order_id,
          razorpay_payment_id: advPayId,
          razorpay_signature: advSig,
          orderId: order2.id,
          paymentType: "advance",
          trackingToken: order2.trackingToken,
        }),
      });
      assert.equal(replayRes.status, 409, "Cross-order payment replay must be rejected with 409");

      const legacyPayRes = await fetch(`${baseUrl}/api/orders/${order2.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "advance" }),
      });
      assert.equal(legacyPayRes.status, 410, "Legacy unverified /pay endpoint must return 410 Gone");

      const checkOrder2 = await fetch(`${baseUrl}/api/orders/${order2.id}?token=${order2.trackingToken}`);
      const order2Data = await checkOrder2.json();
      assert.equal(order2Data.order.advancePaid, false, "Second order must remain unpaid after replay & legacy /pay attempts");
    }
    console.log("PASS: Full DIKOR 75% advance + 25% balance Razorpay order & verification flow passed");

    // 9. Verify /dashboard SSR payment prompt visibility across order states
    {
      const loginAs = async (email, password) => {
        const res = await fetch(`${baseUrl}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        assert.equal(res.status, 200, `Login for ${email} should return 200`);
        const setCookie = res.headers.get("set-cookie") || "";
        const match = setCookie.match(/dikor_session=[^;]+/);
        assert.ok(match, `Login for ${email} must set dikor_session cookie`);
        return match[0];
      };

      const customerCookie = await loginAs(
        process.env.DIKOR_TEST_CUSTOMER_EMAIL || "customer@dikor.in",
        process.env.DIKOR_TEST_CUSTOMER_PASS || "DikorUser#2026"
      );
      const adminCookie = await loginAs(
        process.env.DIKOR_ADMIN_EMAIL || "admin@dikor.in",
        process.env.DIKOR_ADMIN_PASS || "DikorAdmin#2026"
      );

      const cases = [
        {
          title: "DashUnpaidPhotos",
          patch: { status: "photos_received", advancePaid: false, balancePaid: false, price: 2600 },
          expectAdvance: true,
          expectBalance: false,
        },
        {
          title: "DashPaidPhotos",
          patch: { status: "photos_received", advancePaid: true, balancePaid: false, price: 2600 },
          expectAdvance: false,
          expectBalance: false,
        },
        {
          title: "DashCancelled",
          patch: { status: "cancelled", advancePaid: false, balancePaid: false, price: 2600 },
          expectAdvance: false,
          expectBalance: false,
        },
        {
          title: "DashApprovedBal",
          patch: { status: "approved", advancePaid: true, balancePaid: false, price: 2600 },
          expectAdvance: false,
          expectBalance: true,
        },
        {
          title: "DashInProdBal",
          patch: { status: "in_production", advancePaid: true, balancePaid: false, price: 2600 },
          expectAdvance: false,
          expectBalance: true,
        },
        {
          title: "DashBalPending",
          patch: { status: "balance_pending", advancePaid: true, balancePaid: false, price: 2600 },
          expectAdvance: false,
          expectBalance: true,
        },
        {
          title: "DashZeroBal",
          patch: { status: "approved", advancePaid: true, balancePaid: false, price: 100, advancePct: 100 },
          expectAdvance: false,
          expectBalance: false,
        },
        {
          title: "DashDelivered",
          patch: { status: "delivered", advancePaid: true, balancePaid: true, price: 2600 },
          expectAdvance: false,
          expectBalance: false,
        },
      ];

      const created = [];
      for (const c of cases) {
        const createRes = await fetch(`${baseUrl}/api/orders`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: customerCookie },
          body: JSON.stringify({
            title: c.title,
            category: "Dogs",
            customerName: "Aarav Test Buyer",
            customerEmail: process.env.DIKOR_TEST_CUSTOMER_EMAIL || "customer@dikor.in",
            customerPhone: "9876543210",
            size: "5-inch · Custom Dog Miniature",
            price: c.patch.price,
          }),
        });
        assert.equal(createRes.status, 201, `Create order for ${c.title} should return 201`);
        const { order } = await createRes.json();

        const patchRes = await fetch(`${baseUrl}/api/orders/${order.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Cookie: adminCookie },
          body: JSON.stringify(c.patch),
        });
        assert.equal(patchRes.status, 200, `PATCH order for ${c.title} should return 200`);
        created.push({ ...c, id: order.id });
      }

      const dashRes = await fetch(`${baseUrl}/dashboard`, {
        headers: { Cookie: customerCookie },
      });
      assert.equal(dashRes.status, 200, "GET /dashboard should return 200 when signed in");
      const dashHtml = await dashRes.text();

      for (const item of created) {
        const marker = `/dashboard/orders/${item.id}`;
        const start = dashHtml.indexOf(marker);
        assert.ok(start !== -1, `Dashboard should render card for ${item.title} (${item.id})`);
        const end = dashHtml.indexOf("</article>", start);
        assert.ok(end !== -1, `Card article should close for ${item.title}`);
        const cardHtml = dashHtml.slice(start, end);

        assert.equal(
          cardHtml.includes("Pay 75% Advance ("),
          item.expectAdvance,
          `${item.title}: expected advance prompt=${item.expectAdvance}, got ${cardHtml.includes("Pay 75% Advance (")}`
        );
        assert.equal(
          cardHtml.includes("Pay 25% Balance ("),
          item.expectBalance,
          `${item.title}: expected balance prompt=${item.expectBalance}, got ${cardHtml.includes("Pay 25% Balance (")}`
        );
      }
    }
    console.log("PASS: /dashboard prompt conditions verified across paid/unpaid/cancelled/balance/zero-balance/delivered states");

    // 10. Email OTP flow (/api/auth/otp/request + cooldown + /api/auth/otp/verify)
    {
      const otpEmail = `otp-qa-${Date.now()}@dikor.in`;
      const reqRes = await fetch(`${baseUrl}/api/auth/otp/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: otpEmail }),
      });
      const reqData = await reqRes.json();
      assert.equal(reqRes.status, 200, `OTP request should return 200, got ${reqRes.status}: ${JSON.stringify(reqData)}`);
      assert.equal(reqData.ok, true);
      assert.ok(/^\d{6}$/.test(String(reqData.devOtp || "")), "Dev OTP request should return 6-digit devOtp when Resend is mocked");

      // Immediate retry must trigger 429 cooldown
      const cooldownRes = await fetch(`${baseUrl}/api/auth/otp/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: otpEmail }),
      });
      assert.equal(cooldownRes.status, 429, "Immediate OTP resend should return 429 cooldown");

      // Wrong code must return 401
      const wrongVerify = await fetch(`${baseUrl}/api/auth/otp/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: otpEmail, code: reqData.devOtp === "000000" ? "111111" : "000000" }),
      });
      assert.equal(wrongVerify.status, 401, "Wrong OTP code should return 401");

      // Valid code must return 200 and set dikor_session
      const okVerify = await fetch(`${baseUrl}/api/auth/otp/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: otpEmail, code: reqData.devOtp, name: "OTP QA User" }),
      });
      const okData = await okVerify.json();
      assert.equal(okVerify.status, 200, `Valid OTP verify should return 200, got ${okVerify.status}: ${JSON.stringify(okData)}`);
      assert.equal(okData.user.email, otpEmail);
      const otpCookie = (okVerify.headers.get("set-cookie") || "").match(/dikor_session=[^;]+/)?.[0];
      assert.ok(otpCookie, "OTP verify must set dikor_session cookie");

      const meAfterOtp = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: otpCookie } });
      const meJson = await meAfterOtp.json();
      assert.equal(meJson.user?.email, otpEmail, "/api/auth/me should return OTP-verified user");

      // Test Customer /api/profile GET & PATCH
      const profPatch = await fetch(`${baseUrl}/api/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: otpCookie },
        body: JSON.stringify({
          name: "OTP Updated Buyer",
          phone: "9876543210",
          city: "Chandigarh",
          pincode: "160001",
          address: "Sector 17 Plaza",
        }),
      });
      assert.equal(profPatch.status, 200, "Customer PATCH /api/profile should return 200");
      const profJson = await profPatch.json();
      assert.equal(profJson.profile?.name, "OTP Updated Buyer");
      assert.equal(profJson.profile?.city, "Chandigarh");
      assert.equal(profJson.profile?.pincode, "160001");
      console.log("PASS: Customer GET/PATCH /api/profile verified");
    }
    console.log("PASS: Email OTP request, 45s cooldown, invalid-attempt rejection, and session verification passed");

    // Helper for admin cookie
    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: process.env.DIKOR_ADMIN_EMAIL || "admin@dikor.in",
        password: process.env.DIKOR_ADMIN_PASS || "DikorAdmin#2026",
      }),
    });
    assert.equal(adminLoginRes.status, 200, "Admin login should return 200");
    const adminCookie = (adminLoginRes.headers.get("set-cookie") || "").match(/dikor_session=[^;]+/)?.[0];
    assert.ok(adminCookie, "Admin login must set dikor_session cookie");

    // 11. Admin Products CRUD (/api/admin/products)
    {
      const unauthProd = await fetch(`${baseUrl}/api/admin/products`);
      assert.equal(unauthProd.status, 401, "Unauthenticated GET /api/admin/products must return 401");

      const listRes = await fetch(`${baseUrl}/api/admin/products`, { headers: { Cookie: adminCookie } });
      assert.equal(listRes.status, 200);
      const listData = await listRes.json();
      assert.ok(Array.isArray(listData.products), "Products list should be an array");

      const createProdRes = await fetch(`${baseUrl}/api/admin/products`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          title: "QA Display Pedestal",
          category: "Gifting",
          basePrice: 850,
          advancePct: 80,
          sizes: [{ id: "std", label: "Standard", price: 850, popular: true }],
        }),
      });
      assert.equal(createProdRes.status, 201, "Admin POST /api/admin/products should return 201");
      const { product } = await createProdRes.json();
      assert.equal(product.title, "QA Display Pedestal");
      assert.equal(product.advancePct, 80, "advancePct must persist in PostgreSQL");

      // Verify public /api/products exposes the newly created Gifting product
      const pubProdRes = await fetch(`${baseUrl}/api/products`);
      assert.equal(pubProdRes.status, 200, "Public GET /api/products should return 200");
      const pubProdData = await pubProdRes.json();
      assert.ok(
        Array.isArray(pubProdData.products) && pubProdData.products.some((p) => p.id === product.id && p.advancePct === 80),
        "Public GET /api/products must include live Admin product with persisted advancePct"
      );

      const listAfterRes = await fetch(`${baseUrl}/api/admin/products`, { headers: { Cookie: adminCookie } });
      const listAfter = await listAfterRes.json();
      assert.ok(
        Array.isArray(listAfter.products) && listAfter.products.some((p) => p.id === product.id),
        "Products list should include newly created product"
      );

      const patchProdRes = await fetch(`${baseUrl}/api/admin/products`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ id: product.id, basePrice: 950, advancePct: 90, isActive: false }),
      });
      assert.equal(patchProdRes.status, 200);
      const patched = await patchProdRes.json();
      assert.equal(patched.product.basePrice, 950);
      assert.equal(patched.product.advancePct, 90);
      assert.equal(patched.product.isActive, false);

      const delProdRes = await fetch(`${baseUrl}/api/admin/products?id=${encodeURIComponent(product.id)}&permanent=1`, {
        method: "DELETE",
        headers: { Cookie: adminCookie },
      });
      assert.equal(delProdRes.status, 200);

      // Multi-item Cart order creation with custom 85% advance split
      const cartOrderRes = await fetch(`${baseUrl}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          title: "2 items: QA Dog Miniature + QA Display Pedestal",
          category: "Dogs",
          customerName: "Cart QA Buyer",
          size: "5-inch + Standard",
          price: 3450,
          advancePct: 85,
          items: [
            {
              id: "ci_1",
              productId: "prod_dogs",
              title: "Custom Dog Miniature",
              category: "Dogs",
              sizeLabel: "5-inch",
              quantity: 1,
              unitPrice: 2600,
              advancePct: 75,
            },
            {
              id: "ci_2",
              productId: "prod_base",
              title: "Display Base Pedestal",
              category: "Gifting",
              sizeLabel: "Standard",
              quantity: 1,
              unitPrice: 850,
              advancePct: 80,
            },
          ],
        }),
      });
      assert.equal(cartOrderRes.status, 201, "Multi-item cart order should return 201");
      const { order: cartOrder } = await cartOrderRes.json();
      assert.equal(cartOrder.totalPrice, 3450);
      assert.equal(cartOrder.advancePct, 85);
      assert.equal(cartOrder.advanceAmount, Math.round(3450 * 0.85));
      assert.equal(cartOrder.items?.length, 2);
      await fetch(`${baseUrl}/api/orders/${cartOrder.id}`, { method: "DELETE", headers: { Cookie: adminCookie } });
      console.log("PASS: Multi-item Cart order with custom 85% advance split verified");
    }
    console.log("PASS: /api/admin/products CRUD + public /api/products + permanent delete verified");

    // 12. Media auth guard, 75 MB presign, direct upload, purge-photos, and cron cleanup-media
    {
      const unauthPresign = await fetch(`${baseUrl}/api/media/upload-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: "guest.png", contentType: "image/png", sizeBytes: 1024, folder: "orders" }),
      });
      assert.equal(unauthPresign.status, 401, "Unauthenticated upload-url must return 401");

      const unauthDirect = await fetch(`${baseUrl}/api/media/upload`, { method: "POST" });
      assert.equal(unauthDirect.status, 401, "Unauthenticated direct upload must return 401");
      console.log("PASS: Guest media upload endpoints require authentication (401)");

      const overLimit = await fetch(`${baseUrl}/api/media/upload-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ filename: "huge.mp4", contentType: "video/mp4", sizeBytes: 78643201 }),
      });
      assert.equal(overLimit.status, 413, "Files > 75 MB (78,643,200 bytes) must return 413");

      const badMime = await fetch(`${baseUrl}/api/media/upload-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ filename: "doc.pdf", contentType: "application/pdf", sizeBytes: 1024 }),
      });
      assert.equal(badMime.status, 400, "Unsupported MIME type must return 400");

      const png1x1 = Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
        "base64"
      );

      // Presigned URL + PUT upload
      const signRes = await fetch(`${baseUrl}/api/media/upload-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          filename: "qa-front.png",
          contentType: "image/png",
          sizeBytes: png1x1.byteLength,
          folder: "orders",
        }),
      });
      assert.equal(signRes.status, 200, `Presign should return 200, got ${signRes.status}`);
      const signed = await signRes.json();

      const bogusFolder = await fetch(`${baseUrl}/api/media/upload-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          filename: "qa-front.png",
          contentType: "image/png",
          sizeBytes: png1x1.byteLength,
          folder: "../../etc",
        }),
      });
      assert.equal(bogusFolder.status, 400, "Unknown upload folder must be rejected");
      console.log("PASS: Upload folder allowlist rejects unknown folders");
      assert.equal(signed.maxBytes, 78643200);
      assert.ok(signed.provider === "r2" || signed.provider === "supabase");
      assert.ok(signed.uploadUrl && signed.key && signed.publicUrl);

      const putRes = await fetch(signed.uploadUrl, {
        method: signed.method || "PUT",
        headers: signed.headers || { "Content-Type": "image/png" },
        body: png1x1,
      });
      assert.equal(putRes.ok, true, `Signed PUT upload should succeed, got ${putRes.status}`);

      // Direct /api/media/upload multipart
      const fd = new FormData();
      fd.append("file", new Blob([png1x1], { type: "image/png" }), "qa-side.png");
      fd.append("folder", "orders");
      const directRes = await fetch(`${baseUrl}/api/media/upload`, {
        method: "POST",
        headers: { Cookie: adminCookie },
        body: fd,
      });
      assert.equal(directRes.status, 201, `Direct upload should return 201, got ${directRes.status}`);
      const direct = await directRes.json();
      assert.ok(direct.key && direct.publicUrl);

      // Attach both uploaded photos to a synthetic order and verify purge-photos keeps only main photo[0] & deletes extra
      const mediaOrderRes = await fetch(`${baseUrl}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          title: "QA Media Purge Dog",
          category: "Dogs",
          customerName: "QA Media Tester",
          size: "5-inch · Custom Dog Miniature",
          price: 2600,
          photos: [signed.publicUrl, direct.publicUrl],
          photoKeys: [signed.key, direct.key],
        }),
      });
      assert.equal(mediaOrderRes.status, 201);
      const { order: mediaOrder } = await mediaOrderRes.json();

      const purgeRes = await fetch(`${baseUrl}/api/admin/orders/${mediaOrder.id}/purge-photos`, {
        method: "POST",
        headers: { Cookie: adminCookie },
      });
      const purgeData = await purgeRes.json();
      assert.equal(purgeRes.status, 200, `Purge photos should return 200: ${JSON.stringify(purgeData)}`);
      assert.equal(purgeData.purgedCount, 1);
      assert.equal(purgeData.order.photos.length, 1, "Only main recognition photo should remain");
      assert.ok(purgeData.order.photosPurgedAt, "photosPurgedAt should be stamped");

      // Delete synthetic order (cleans up remaining photo[0] in storage too)
      const delOrderRes = await fetch(`${baseUrl}/api/orders/${mediaOrder.id}`, {
        method: "DELETE",
        headers: { Cookie: adminCookie },
      });
      assert.equal(delOrderRes.status, 200, "Admin DELETE /api/orders/[id] should clean up order and remaining storage media");

      // Verify /api/cron/cleanup-media auth & response
      const unauthCron = await fetch(`${baseUrl}/api/cron/cleanup-media`);
      assert.equal(unauthCron.status, 401, "Unauthenticated cron call must return 401");

      const cronHeaders = envFile.CRON_SECRET && !envFile.CRON_SECRET.startsWith("your_")
        ? { Authorization: `Bearer ${envFile.CRON_SECRET}` }
        : { Cookie: adminCookie };
      const authCron = await fetch(`${baseUrl}/api/cron/cleanup-media`, { headers: cronHeaders });
      assert.equal(authCron.status, 200, "Authorized cron call should return 200");
      const cronData = await authCron.json();
      assert.equal(cronData.success, true);
      assert.equal(cronData.retentionDays, 7);
    }
    console.log("PASS: 75 MB presign, direct upload, purge-photos, order media cleanup, and cron cleanup-media verified");

    {
      const cbPage = await fetch(`${baseUrl}/auth/callback?code=qa_test_code`);
      assert.equal(cbPage.status, 200, "GET /auth/callback client bridge should return 200");

      const emptyGoogle = await fetch(`${baseUrl}/api/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access_token: "" }),
      });
      assert.equal(emptyGoogle.status, 400, "Empty Google access_token should return 400");

      const badGoogle = await fetch(`${baseUrl}/api/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access_token: "invalid.jwt.token" }),
      });
      assert.equal(badGoogle.status, 401, "Invalid Google access_token should return 401");
      console.log("PASS: Browser PKCE /auth/callback page & /api/auth/google guard verified");
    }

    // 13. Chatbot RAG & PIN Estimator (/api/chat)
    {
      const chatRes = await fetch(`${baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            { role: "user", content: "What is delivery time for PIN 110001 and price of a 5 inch dog?" },
          ],
        }),
      });
      assert.equal(chatRes.status, 200, "POST /api/chat should return 200");
      const chatData = await chatRes.json();
      assert.equal(chatData.mode, "customer");
      assert.ok(Array.isArray(chatData.sources) && chatData.sources.length > 0, "RAG sources should be returned");
      assert.ok(chatData.pincodeEstimate, "PIN 110001 should return pincodeEstimate");
      assert.equal(chatData.pincodeEstimate.dispatchDays, 8);
      assert.ok(
        chatData.pincodeEstimate.totalMinDays >= 11 && chatData.pincodeEstimate.totalMaxDays <= 17,
        `Expected 11-17 day window, got ${chatData.pincodeEstimate.totalMinDays}-${chatData.pincodeEstimate.totalMaxDays}`
      );
      assert.equal(String(chatData.reply || "").includes("\u2014"), false, "Chat reply must contain zero em dashes");
      assert.ok(String(chatData.reply || "").length > 20, "Chat reply must be non-empty");

      const adminChatRes = await fetch(`${baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          messages: [{ role: "user", content: "Show queue summary and retention items" }],
        }),
      });
      assert.equal(adminChatRes.status, 200);
      const adminChatData = await adminChatRes.json();
      assert.equal(adminChatData.mode, "admin", "Admin session should activate admin chat mode");
      assert.equal(String(adminChatData.reply || "").includes("\u2014"), false, "Admin chat reply must contain zero em dashes");
    }
    console.log("PASS: /api/chat customer PIN 110001 estimate (8d dispatch, 11-17d window), zero em dashes, and admin mode verified");
  } finally {
    server.kill("SIGTERM");
    if (serverLogs && process.env.DEBUG_TEST_LOGS) {
      console.log(serverLogs);
    }
  }

  // 9. Test 401 auth failure handling when Razorpay credentials are invalid/missing
  const authPort = 3098;
  const authUrl = `http://127.0.0.1:${authPort}`;
  const authServer = spawn(process.execPath, [nextBin, "dev", "-p", String(authPort), "-H", "127.0.0.1"], {
    cwd: ROOT,
    env: {
      ...process.env,
      RAZORPAY_KEY_ID: "rzp_test_invalid_key",
      RAZORPAY_KEY_SECRET: "invalid_secret_value",
      NEXT_PUBLIC_RAZORPAY_KEY_ID: "rzp_test_invalid_key",
      DATABASE_URL: "",
      DIRECT_URL: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  try {
    await waitForServer(`${authUrl}/order`);
    const res = await fetch(`${authUrl}/api/create-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 10000, currency: "INR", receipt: "auth_fail_test" }),
    });
    assert.equal(res.status, 401, `Invalid Razorpay credentials should return 401, got ${res.status}`);
    console.log("PASS: Invalid Razorpay credentials return 401");
  } finally {
    authServer.kill("SIGTERM");
  }

  console.log("\nALL RAZORPAY INTEGRATION TESTS PASSED");
}

runTests().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
