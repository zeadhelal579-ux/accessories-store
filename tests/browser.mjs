// Disposable local end-to-end and accessibility checks.
import { chromium, firefox } from "playwright";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const base = process.env.STORE_TEST_URL || "http://127.0.0.1:3000";
assert(["127.0.0.1", "localhost"].includes(new URL(base).hostname));
const audit = async (p, name) => {
  await p.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const errors = await p.evaluate(async () =>
    (await axe.run()).violations.map((v) => [
      v.id,
      v.nodes.length,
      v.nodes[0].target,
    ]),
  );
  console.log(name, errors);
  assert.deepEqual(errors, []);
};
for (const type of [chromium, firefox]) {
  const b = await type.launch();
  try {
    const page = await b.newPage();
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400)
        console.log("HTTP", r.status(), new URL(r.url()).pathname);
    });
    const click = (text) =>
      page.getByText(text, { exact: true }).first().click();
    const fill = (name, value) =>
      page
        .locator('[name="' + name + '"]')
        .first()
        .fill(value);
    const load = async (path) => {
      await page.goto(base + path, { waitUntil: "networkidle" });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
        path,
      );
    };
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 970 });
      await load("/");
      assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
      await page.screenshot({
        path: "../docs/audit/" + type.name() + width + ".jpg",
        quality: 85,
      });
      if (type === chromium) await audit(page, "home" + width);
    }
    await load("/p/sun-pendant");
    await click("أضيفي للسلة");
    await click("عرض السلة");
    await page.waitForLoadState("networkidle");
    await fill("code", "LUMA10");
    await click("تطبيق");
    await page.getByText("إزالة", { exact: true }).waitFor();
    await page.selectOption("[name=gift_id]", { index: 1 });
    await fill("message", "تهانينا");
    await click("حفظ التغليف");
    await page.getByText("اتحفظ اختيارك", { exact: true }).waitFor();
    await click("إتمام الطلب");
    await page.waitForLoadState("networkidle");
    if (type === chromium) await audit(page, "checkout");
    const phone = "0100000" + Math.floor(1000 + Math.random() * 8999);
    await fill("name", "اختبار محلي");
    await fill("phone", phone);
    await page.selectOption("[name=governorate_id]", { index: 1 });
    await page.selectOption("[name=area_id]", { index: 1 });
    await fill("street", "شارع الاختبار");
    await fill("landmark", "بجوار المدرسة");
    await click("تأكيد الطلب");
    await page.waitForURL("**/thanks");
    await page.getByText("استلمنا طلبك").waitFor();
    const number = page.url().split("/").at(-2);
    assert((await page.locator("main").innerText()).includes("736"));
    await load("/track");
    await fill("number", number);
    await fill("phone", phone);
    await click("تتبّع");
    await page.getByText("بانتظار التأكيد").waitFor();
    await load("/account/login");
    await fill("phone", phone);
    await click("إرسال الكود");
    const code = await page.locator("[data-testid=demo] b").innerText();
    await fill("code", code);
    await click("دخول");
    await page.getByText(number).waitFor();
    await load("/gift/finder");
    await click("شوفي الاقتراحات");
    await page.locator("article").first().waitFor();
    await load("/c/all");
    await page.locator("article .save").first().click();
    await page.locator("article .save[aria-pressed=true]").waitFor();
    await load("/wishlist");
    await page.locator("article").first().waitFor();
    await page.getByRole("button", { name: "القائمة" }).click();
    await click("English");
    await page.waitForFunction(() => document.documentElement.lang === "en");
    assert.deepEqual(errors, []);
    console.log(
      type.name(),
      "checkout, tracking, login, gifts, wishlist and locale passed",
    );
  } finally {
    await b.close();
  }
}
