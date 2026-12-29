import {test} from "node:test";
import assert from "node:assert/strict";
import {returnPath} from "../lib/oauth-return.ts";

test("Google return keeps checkout and order destinations", () => {
  for (const path of ["/order?resume=1", "/dashboard/orders/123?token=fixture", "/profile"]) {
    assert.equal(returnPath(path), path);
  }
});

test("Google return cannot restart sign-in or leave the site", () => {
  for (const value of [null, "", "/auth", "/auth?next=/auth", "/auth/callback",
      "/order/../auth/callback", "/api/auth/google", "//example.com", "https://example.com"]) {
    assert.equal(returnPath(value), "/dashboard");
  }
});
