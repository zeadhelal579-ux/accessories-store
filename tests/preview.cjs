// Browser regression checks for the full standalone LUMA deployment.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:9323";
async function check(width) {
  const browser = await chromium.launch({ executablePath: process.env.PREVIEW_CHROME });
  try {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(base);
    await page.getByRole("heading", { name: "لمسة تشبهك" }).waitFor();
    assert.equal(await page.locator(".hero").count(), 1);
    await page.getByRole("button", { name: "إضافة أقراط هالة", exact: true }).click();
    await page.getByRole("link", { name: "السلة 1", exact: true }).click();
    await page.getByRole("textbox", { name: "كود خصم" }).fill("LUMA10");
    await page.getByRole("button", { name: "تطبيق", exact: true }).click();
    await page.getByText("441 ج.م", { exact: true }).waitFor();
    await page.getByRole("link", { name: "حسابي", exact: true }).click();
    await page.getByRole("button", { name: "دخول حساب العرض · zead" }).click();
    await page.getByText("LUMADEMO1012").waitFor();
    await page.getByRole("link", { name: "السلة 1", exact: true }).click();
    await page.getByRole("button", { name: "إتمام الطلب", exact: true }).click();
    await page.getByLabel("العناوين المحفوظة").selectOption({ label: "١٢ شارع العرض — عنوان تجريبي" });
    await page.getByRole("button", { name: "تأكيد الطلب", exact: true }).click();
    await page.getByRole("heading", { name: "استلمنا طلبك" }).waitFor();
    await page.getByText("491 ج.م", { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    assert.deepEqual(errors, []);
    console.log("PASS full storefront", width);
  } finally {
    await browser.close();
  }
}
(async () => {
  for (const width of [390, 1366]) await check(width);
})().catch(error => { console.error(error); process.exitCode = 1; });
