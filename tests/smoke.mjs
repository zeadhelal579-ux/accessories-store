// Local route and responsive checks plus bounded, read-only catalog traffic.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
const root = "http://127.0.0.1:3000";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 780 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const paths = [
    "/",
    "/c/necklaces",
    "/search?q=pearl",
    "/p/halo-hoops",
    "/pages/privacy",
    "/gift/builder",
    "/gift/finder",
    "/track",
    "/account/login",
    "/wishlist",
    "/cart",
    "/checkout",
    "/account/addresses",
    "/account/profile",
    "/account/orders",
  ];
  for (const path of paths) {
    const response = await page.goto(root + path, { waitUntil: "networkidle" });
    assert.equal(response.status(), 200, path);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
      path,
    );
    if (path.startsWith("/p/"))
      assert.equal(
        await page.locator('script[type="application/ld+json"]').count(),
        1,
      );
  }
  assert.deepEqual(errors, []);
  for (const path of ["/robots.txt", "/sitemap.xml"])
    assert.equal((await fetch(root + path)).status, 200);
  assert.equal((await fetch(root + "/not-a-page")).status, 404);
  const timings = [];
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      for (let i = 0; i < 10; i++) {
        const t = performance.now(),
          r = await fetch(root + "/api/products");
        assert.equal(r.status, 200);
        assert((await r.json()).items.length > 0);
        timings.push(Math.round(performance.now() - t));
      }
    }),
  );
  timings.sort((a, b) => a - b);
  const result = {
    pages: paths.length,
    seo: 3,
    notFound: true,
    requests: timings.length,
    concurrency: 5,
    p50_ms: timings[24],
    p95_ms: timings[47],
    max_ms: timings.at(-1),
  };
  console.log(result);
  writeFileSync("../docs/audit/smoke.json", JSON.stringify(result, null, 2));
} finally {
  await browser.close();
}
