// Store shell, navigation, basket and guest favorites.
"use client";
import { useEffect, useState } from "react";
import { Consent, track } from "./analytics";
import { resetDemo } from "./demo-session";
import {
  Search,
  Heart,
  ShoppingBag,
  UserRound,
  Menu,
  X,
  Truck,
  ArrowLeft,
  ArrowRight,
  Gift,
  PackageCheck,
} from "lucide-react";
import type { Props, Cart, User, Product } from "./types";
import { Context, api, useShop, type Shop } from "./shop";
import { Catalog, Details, Grid, Finder } from "./catalog";
import { Basket, Checkout } from "./checkout";
import { Account, Tracking, OrderScreen, ReviewForm } from "./account";

const errors: Record<string, [string, string]> = {
  INVALID_PHONE: [
    "اكتبي رقم موبايل مصري صحيح",
    "Enter a valid Egyptian mobile number",
  ],
  INVALID_COUPON: ["الكود غير صالح للسلة دي", "Coupon does not apply"],
  OUT_OF_STOCK: ["الكمية المطلوبة مش متاحة", "Quantity unavailable"],
  INVALID_OTP: ["الكود غير صحيح أو انتهت صلاحيته", "Invalid or expired code"],
  LOGIN_REQUIRED: ["سجّلي دخولك الأول", "Sign in first"],
  NOT_FOUND: ["راجعي البيانات وحاولي تاني", "Check your details and try again"],
  RATE_LIMITED: [
    "محاولات كتير، جربي بعد شوية",
    "Too many attempts. Try again later",
  ],
  PRICE_CHANGED: ["السعر اتغير، راجعي السلة", "Price changed. Review cart"],
  GIFT_CAPACITY: [
    "اختاري علبة أكبر أو قللي الكمية",
    "Choose a bigger box or fewer pieces",
  ],
  CONFLICT: ["الطلب ده اتسجل قبل كده", "Already submitted"],
  RETURN_UNAVAILABLE: ["انتهت مدة الاسترجاع", "Return period ended"],
  INVALID_IMAGE: ["ارفعي صورة أقل من ٥ ميجا", "Use a photo smaller than 5 MB"],
  COD_LIMIT: ["قيمة الطلب أكبر من حد الدفع عند الاستلام", "COD limit exceeded"],
  UNAVAILABLE: ["المتجر غير متاح مؤقتًا", "Temporarily unavailable"],
};
export default function Store(props: Props) {
  const { english, config } = props;
  const t = (ar: string, en: string) => (english ? en : ar);
  const label: Shop["label"] = (item) => t(item.name, item.en);
  const money = (n: number) =>
    (n / 100).toLocaleString("en-US", { maximumFractionDigits: 2 }) +
    t(" ج.م", " EGP");
  const [cart, setCart] = useState<Cart>(),
    [user, setUser] = useState<User>(),
    [wishes, setWishes] = useState<Product[]>([]),
    [busy, setBusy] = useState(false),
    [notice, notify] = useState("");
  function fail(e: unknown) {
    const pair = errors[e instanceof Error ? e.message : ""];
    notify(
      pair
        ? t(...pair)
        : t(
            "تعذّر إتمام العملية. راجعي البيانات وحاولي تاني",
            "Could not complete request. Check details and try again.",
          ),
    );
  }
  function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    fn()
      .catch(fail)
      .finally(() => setBusy(false));
  }
  useEffect(() => {
    api<Cart>("cart").then(setCart).catch(fail);
    api<User>("auth/me")
      .then(async (u) => {
        setUser(u);
        if (!config.modules.wishlist) return;
        const guest: Product[] = JSON.parse(
          localStorage.getItem("saved") || "[]",
        );
        if (u.phone) {
          for (const p of guest)
            await api("wishlist", "POST", { product_id: p.id });
          localStorage.removeItem("saved");
          setWishes(await api("wishlist"));
        } else setWishes(guest);
      })
      .catch(fail);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => notify(""), 3500);
    return () => clearTimeout(id);
  }, [notice]);
  function toggle(p: Product) {
    run(async () => {
      const saved = wishes.some((w) => p.id === w.id);
      const next = user?.phone
        ? await api<Product[]>(
            saved ? "wishlist/" + p.id : "wishlist",
            saved ? "DELETE" : "POST",
            { product_id: p.id },
          )
        : saved
          ? wishes.filter((w) => w.id !== p.id)
          : [...wishes, p];
      if (!user?.phone) localStorage.setItem("saved", JSON.stringify(next));
      setWishes(next);
      notify(
        saved
          ? t("اتشالت من المفضلة", "Removed")
          : t("اتضافت للمفضلة", "Saved"),
      );
    });
  }
  function add(id: number, quantity = 1) {
    run(async () => {
      setCart(await api("cart/items", "POST", { variant_id: id, quantity }));
      track("AddToCart");
      notify(t("اتضافت للسلة", "Added to bag"));
    });
  }
  return (
    <Context.Provider
      value={{
        ...props,
        t,
        label,
        money,
        user,
        cart,
        setCart,
        add,
        toggle,
        wishes,
        run,
        busy,
        notify,
      }}
    >
      <div
        style={
          {
            "--accent": /^#[0-9a-f]{6}$/i.test(config.accent)
              ? config.accent
              : "#512f25",
          } as React.CSSProperties
        }
      >
        <Header />
        <main id="content">
          <Screen />
        </main>
        <footer>
          <Consent />
          <div className="wrap row">
            <a className="brand" href="/">
              {config.name}
            </a>
            <div className="links">
              {config.pages.map((p) => (
                <a key={p.slug} href={"/pages/" + p.slug}>
                  {label(p)}
                </a>
              ))}
              {config.whatsapp && (
                <a href={"https://wa.me/" + config.whatsapp.replace(/\D/g, "")}>
                  WhatsApp
                </a>
              )}
            </div>
            <a href="/track">{t("تتبّع الطلب", "Track order")}</a>
            <button onClick={() => { resetDemo(); localStorage.removeItem("saved"); location.assign("/"); }}>{t("إعادة ضبط العرض", "Reset demo")}</button>
          </div>
        </footer>
        <div role="status" className={notice ? "toast" : ""}>
          {notice}
          {notice === t("اتضافت للسلة", "Added to bag") && (
            <a href="/cart">{t("عرض السلة", "View bag")}</a>
          )}
        </div>
      </div>
    </Context.Provider>
  );
}
function Header() {
  const { config, t, money, cart, categories, path } = useShop();
  const [open, menu] = useState(false),
    [search, show] = useState(false);
  const count = cart?.items.reduce((a, x) => a + x.quantity, 0) || 0;
  const nav = [
    ["/", t("الرئيسية", "Home")],
    ["/c/all", t("كل القطع", "Shop all")],
    ...categories.map((c) => ["/c/" + c.slug, t(c.name, c.en)]),
    ...(config.modules.finder ? [["/gift/finder", t("الهدايا", "Gifts")]] : []),
  ];
  return (
    <>
      <a href="#content" className="skip">
        {t("انتقلي للمحتوى", "Skip to content")}
      </a>
      <div
        className="announcement"
        role="region"
        aria-label={t("التوصيل", "Delivery")}
      >
        <Truck size={16} />
        {t("شحن مجاني لكل مصر للطلبات من ", "Free shipping across Egypt from ")}
        {money(config.free_shipping)}
      </div>
      <header>
        <div className="wrap toolbar">
          <div className="icons">
            <button
              className="mobile"
              aria-label={t("القائمة", "Menu")}
              onClick={() => menu(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
            <button
              onClick={() => show(!search)}
              aria-label={t("بحث", "Search")}
            >
              <Search />
            </button>
            <a href="/track" className="desktop track">
              <PackageCheck />
              {t("تتبّع طلبك", "Track order")}
            </a>
          </div>
          <a href="/" className="brand">
            {config.name}
          </a>
          <div className="icons end">
            {config.modules.english && (
              <button className="desktop" onClick={language}>
                {t("EN", "عربي")}
              </button>
            )}
            <a
              className="desktop"
              href="/account/orders"
              aria-label={t("حسابي", "Account")}
            >
              <UserRound />
            </a>
            {config.modules.wishlist && (
              <a aria-label={t("المفضلة", "Wishlist")} href="/wishlist">
                <Heart />
              </a>
            )}
            <a
              className="bag"
              aria-label={t("السلة", "Bag") + " " + count}
              href="/cart"
            >
              <ShoppingBag />
              <small>{count}</small>
            </a>
          </div>
        </div>
        {search && (
          <form className="wrap search" action="/search">
            <input
              name="q"
              autoFocus
              required
              aria-label={t("بحث", "Search")}
              placeholder={t("بتدوري على إيه؟", "Find a piece")}
            />
            <button className="btn">{t("بحث", "Search")}</button>
          </form>
        )}
        <nav className={open ? "open" : ""}>
          {nav.map(([href, text]) => (
            <a
              key={href}
              className={href === "/" + path ? "active" : ""}
              href={href}
            >
              {href === "/gift/finder" && <Gift size={17} />}
              {text}
            </a>
          ))}
          <a className="mobile" href="/account/orders">
            {t("حسابي", "Account")}
          </a>
          <a className="mobile" href="/track">
            {t("تتبّع الطلب", "Track")}
          </a>
          {config.modules.english && (
            <button className="mobile" onClick={language}>
              {t("English", "العربية")}
            </button>
          )}
        </nav>
      </header>
    </>
  );
}
function language() {
  document.cookie =
    "lang=" +
    (document.documentElement.lang === "en" ? "ar" : "en") +
    ";path=/;max-age=31536000;SameSite=Lax";
  location.reload();
}
function Screen() {
  const { path, catalog, wishes, page, t, label, english, config } = useShop();
  const Arrow = english ? ArrowRight : ArrowLeft;
  if (!path)
    return (
      <>
        <section
          className="hero"
          style={{ "--hero": `url("${config.hero}")` } as React.CSSProperties}
        >
          <div className="wrap">
            <div className="copy">
              <div className="eyebrow">
                <span /> {t("تشكيلة جديدة", "NEW COLLECTION")}
              </div>
              <h1>{t(config.headline, config.headline_en)}</h1>
              <p>{t(config.subtitle, config.subtitle_en)}</p>
              <a className="btn light" href="/c/all">
                {t("تسوّقي التشكيلة", "Shop collection")}
                <Arrow size={21} />
              </a>
            </div>
          </div>
        </section>
        <section className="wrap section">
          <div className="row heading">
            <h2>{t("اختياراتنا ليكي", "Our picks")}</h2>
            <a className="inline" href="/c/all">
              {t("عرض الكل", "View all")} <Arrow size={19} />
            </a>
          </div>
          <Grid
            products={[...catalog.items]
              .sort((a, b) => Number(b.featured) - Number(a.featured))
              .slice(0, 4)}
          />
        </section>
        {config.modules.gifts && (
          <section className="wrap giftbanner">
            <Gift />
            <h2>{t("هدية على ذوقك", "A personal gift")}</h2>
            <a href="/gift/builder" className="btn">
              {t("جهّزي هديتك", "Build a gift")}
            </a>
          </section>
        )}
        <section className="wrap section">
          <h2>{t("اكتشفي المزيد", "More to discover")}</h2>
          <Grid
            products={catalog.items.filter((p) => !p.featured).slice(0, 4)}
          />
        </section>
      </>
    );
  if (path === "wishlist")
    return (
      <section className="wrap section">
        <h1>{t("المفضلة", "Wishlist")}</h1>
        <Grid products={wishes} />
      </section>
    );
  if (path.startsWith("p/")) return <Details />;
  if (path === "gift/finder") return <Finder />;
  if (path === "cart") return <Basket />;
  if (path === "checkout") return <Checkout />;
  if (path === "track") return <Tracking />;
  if (path.startsWith("account/")) return <Account />;
  if (path.startsWith("review/")) return <ReviewForm />;
  if (path.startsWith("orders/") || path === "payment/result")
    return <OrderScreen />;
  if (page)
    return (
      <section className="narrow">
        <h1>{label(page)}</h1>
        <p>{t(page.body, page.body_en)}</p>
      </section>
    );
  return <Catalog />;
}
