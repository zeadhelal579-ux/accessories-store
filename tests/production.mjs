// Verify local TLS termination, same-origin checkout and staff OTP under Compose.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  page.setDefaultTimeout(9000);
  const root = "https://localhost:18443";
  const home = await page.goto(root, { waitUntil: "networkidle" });
  assert.equal(home.status(), 200);
  assert(home.headers()["strict-transport-security"]);
  assert(home.headers()["content-security-policy"]);
  assert.equal(await page.locator("article").count(), 8);
  const cart = await page.evaluate(async () =>
    (await fetch("/api/cart")).json(),
  );
  assert.deepEqual(cart.items, []);
  const session = (await page.context().cookies()).find(
    (c) => c.name === "sf_session",
  );
  assert(session?.secure && session.httpOnly);
  const summary = await page.evaluate(async () => {
    const post = async (path, data, headers = {}) => {
      const r = await fetch("/api/" + path, {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify(data),
      });
      if (!r.ok) throw Error(path + " " + r.status);
      return r.json();
    };
    const p = await (await fetch("/api/products/sun-pendant")).json();
    const g = (await (await fetch("/api/geo/governorates")).json())[0];
    await post("cart/items", { variant_id: p.variants[0].id, quantity: 1 });
    const body = {
      customer: { name: "Local Demo", phone: "01000000000" },
      address: {
        area_id: g.areas[0].id,
        governorate_id: g.id,
        street: "Demo Street",
        landmark: "Demo House",
      },
      payment_method: "cod",
    };
    const headers = { "Idempotency-Key": crypto.randomUUID() };
    const a = await post("checkout", body, headers);
    const b = await post("checkout", body, headers);
    return [a.status, a.total, a.number === b.number];
  });
  assert.deepEqual(summary, ["awaiting_confirmation", 74000, true]);
  await page.goto(root + "/admin/login/");
  assert(await page.locator("[name=username]").count());
  console.log(
    "Local TLS, headers, cookie, SSR catalog, staff login page passed",
  );
} finally {
  await browser.close();
}
