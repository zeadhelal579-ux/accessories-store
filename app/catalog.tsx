// Product discovery, gift recommendations and variant selection.
"use client";
import { useState, useEffect } from "react";
import { Heart, Plus, Truck, Gift, Check } from "lucide-react";
import { useShop, api, fields, go } from "./shop";
import type { Product } from "./types";
import { Wrapping } from "./checkout";
function Save({ p }: { p: Product }) {
  const { config, t, toggle, wishes } = useShop();
  const saved = wishes.some((x) => x.id === p.id);
  return config.modules.wishlist ? (
    <button
      className="save"
      aria-pressed={saved}
      aria-label={t("حفظ ", "Save ") + t(p.name, p.en)}
      onClick={() => toggle(p)}
    >
      <Heart size={19} fill={saved ? "currentColor" : "none"} />
    </button>
  ) : null;
}
export function Grid({ products }: { products: Product[] }) {
  const { label, t, money, add, busy } = useShop();
  if (!products.length)
    return (
      <div className="empty">
        <p>{t("مفيش قطع هنا لسه", "No pieces here yet")}</p>
        <a className="btn" href="/c/all">
          {t("كل القطع", "Shop all")}
        </a>
      </div>
    );
  return (
    <div className="gridcards">
      {products.map((p) => {
        const variant = p.variants.find((v) => v.max_quantity > 0);
        const link = "/p/" + p.slug;
        return (
          <article key={p.id}>
            <div className="photo">
              <a href={link}>
                <img
                  src={p.image}
                  width="412"
                  height="412"
                  alt={label(p)}
                  loading="lazy"
                />
              </a>
              <Save p={p} />
              {!variant && <span className="tag">{t("نفدت", "Sold out")}</span>}
            </div>
            <div className="row productname">
              <div>
                <h3>
                  <a href={link}>{label(p)}</a>
                </h3>
                <p>{money(Math.min(...p.variants.map((v) => v.price)))}</p>
              </div>
              <button
                className="circle"
                disabled={!variant || busy}
                aria-label={t("إضافة ", "Add ") + label(p)}
                onClick={() =>
                  variant &&
                  (p.variants.length > 1 ? go(link) : add(variant.id))
                }
              >
                <Plus size={19} />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
function Countdown({ ends }: { ends: string }) {
  const [seconds, set] = useState(0);
  useEffect(() => {
    const timer = setInterval(
      () => set(Math.ceil((Date.parse(ends) - Date.now()) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, [ends]);
  return seconds > 0 ? (
    <time dir="ltr">
      {Math.floor(seconds / 86400)}d {Math.floor(seconds / 3600) % 24}h{" "}
      {Math.floor(seconds / 60) % 60}m {seconds % 60}s
    </time>
  ) : null;
}
export function Catalog() {
  const {
    t,
    label,
    catalog,
    path,
    categories,
    collections,
    query,
    cart,
    config,
  } = useShop();
  const group = [...categories, ...collections].find(
    (c) => c.slug === path.split("/")[1],
  );
  const builder = path === "gift/builder";
  const page = Number(query.page || 1);
  const pageUrl = (n: number) =>
    "?" + new URLSearchParams({ ...query, page: String(n) });
  return (
    <section className="wrap section">
      <h1>
        {builder
          ? t("جهّزي هديتك", "Build a gift")
          : path === "search"
            ? t("نتائج البحث", "Search results")
            : group
              ? label(group)
              : t("كل القطع", "Shop all")}
      </h1>
      {group?.ends && <Countdown ends={group.ends} />}
      {builder && config.modules.gifts && (
        <div className="panel">
          <p>
            {t(
              "ضيفي القطع للسلة واختاري العلبة واكتبي الكارت. هيتغلف كل اللي في السلة مع بعض.",
              "Add pieces to your bag, pick a box and write a card. All pieces are wrapped together.",
            )}
          </p>
          <Wrapping />
          <a className="inline" href="/cart">
            {t("راجعي الهدية", "Review gift")} ({cart?.items.length || 0})
          </a>
        </div>
      )}
      <form className="filters">
        <input
          type="search"
          name="q"
          defaultValue={query.q}
          aria-label={t("بحث", "Search")}
          placeholder={t("بحث بالاسم", "Search by name")}
        />
        {!group && (
          <select
            name="category"
            defaultValue={query.category}
            aria-label={t("التصنيف", "Category")}
          >
            <option value="">{t("كل التصنيفات", "Categories")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {label(c)}
              </option>
            ))}
          </select>
        )}
        {!group && (
          <select
            name="collection"
            defaultValue={query.collection}
            aria-label={t("التشكيلة", "Collection")}
          >
            <option value="">{t("كل التشكيلات", "Collections")}</option>
            {collections.map((c) => (
              <option key={c.id} value={c.slug}>
                {label(c)}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label={t("السعر", "Price")}
          name="max_price"
          defaultValue={query.max_price}
        >
          <option value="">{t("كل الأسعار", "Any price")}</option>
          {[400, 600, 800, 1000].map((n) => (
            <option key={n} value={n * 100}>
              ≤ {n} EGP
            </option>
          ))}
        </select>
        <select
          aria-label={t("الترتيب", "Sort")}
          name="sort"
          defaultValue={query.sort}
        >
          <option value="">{t("ترتيب", "Sort")}</option>
          <option value="price">{t("الأقل سعرًا", "Price ↑")}</option>
          <option value="-price">{t("الأعلى سعرًا", "Price ↓")}</option>
        </select>
        <label className="inline">
          <input
            type="checkbox"
            defaultChecked={!!query.in_stock}
            name="in_stock"
            value="1"
          />
          {t("المتاح", "Available")}
        </label>
        <button className="btn">{t("تطبيق", "Apply")}</button>
      </form>
      <Grid products={catalog.items} />
      <div className="row">
        {page > 1 && <a href={pageUrl(page - 1)}>{t("السابق", "Previous")}</a>}
        {catalog.count > page * 24 && (
          <a href={pageUrl(page + 1)}>{t("التالي", "Next")}</a>
        )}
      </div>
    </section>
  );
}
export function Details() {
  const {
    product: p,
    label,
    t,
    money,
    add,
    run,
    busy,
    user,
    notify,
    catalog,
    reviews,
    config,
  } = useShop();
  const [photo, setPhoto] = useState(0),
    [index, set] = useState(0),
    [qty, quantity] = useState(1);
  if (!p) return null;
  const v = p.variants[index],
    images = [p.image, ...p.gallery.filter((x) => /^https:\/\//.test(x))];
  return (
    <section className="wrap section">
      <div className="split">
        <div>
          <div className="photo">
            <a href={images[photo]} target="_blank" rel="noreferrer">
              <img alt={label(p)} src={images[photo]} />
            </a>
            <Save p={p} />
          </div>
          {images.length > 1 && (
            <div className="links">
              {images.map((src, i) => (
                <button key={i} onClick={() => setPhoto(i)}>
                  <img width={72} alt={label(p) + " " + (i + 1)} src={src} />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="stack">
          <h1>{label(p)}</h1>
          <strong className="price">{money(v.price)}</strong>
          <p>
            {t(p.description, p.description_en)} · {p.material}
          </p>
          <div className="row">
            <b>{t("المقاس", "Size")}</b>
            <a className="under" href="/pages/size">
              {t("دليل المقاسات", "Size guide")}
            </a>
          </div>
          <div className="links">
            {p.variants.map((x, i) => (
              <button
                className="chip"
                aria-pressed={i === index}
                onClick={() => {
                  quantity(1);
                  set(i);
                }}
                key={x.id}
              >
                {x.size} · {x.color}
              </button>
            ))}
          </div>
          {v.max_quantity ? (
            <div className="links">
              <div className="stepper">
                <button disabled={qty === 1} onClick={() => quantity(qty - 1)}>
                  −
                </button>
                {qty}
                <button
                  disabled={qty >= v.max_quantity}
                  onClick={() => quantity(qty + 1)}
                >
                  +
                </button>
              </div>
              <button
                disabled={busy}
                className="btn grow"
                onClick={() => add(v.id, qty)}
              >
                {t("أضيفي للسلة", "Add to bag")}
              </button>
            </div>
          ) : config.modules.alerts ? (
            <button
              className="btn"
              onClick={() =>
                user?.phone
                  ? run(async () => {
                      await api("stock-alerts", "POST", { variant_id: v.id });
                      notify(t("هنبلغك أول ما تتوفر", "Alert saved"));
                    })
                  : go("/account/login")
              }
            >
              {t("بلغيني لما تتوفر", "Notify me")}
            </button>
          ) : (
            t("نفدت", "Sold out")
          )}
          <a className="inline" href="/pages/shipping">
            <Truck />
            {t("توصيل لكل محافظات مصر", "Delivery across Egypt")}
          </a>
          <a className="inline" href="/pages/returns">
            <Check />
            {t("سياسة الاسترجاع والاستبدال", "Returns and exchanges")}
          </a>
          {config.modules.gifts && (
            <a className="inline" href="/gift/builder">
              <Gift />
              {t("خيارات تغليف الهدايا", "Gift wrapping")}
            </a>
          )}
        </div>
      </div>
      {config.modules.reviews && (
        <div className="section">
          <h2>
            {t("تقييمات العملاء", "Reviews")} ({reviews.length})
          </h2>
          {reviews.map((r, i) => (
            <blockquote key={i}>
              {"★".repeat(r.rating)} {r.text}
              {r.photo && <img width={120} alt="" src={r.photo} />}
            </blockquote>
          ))}
        </div>
      )}
      <h2>{t("كمّلي الإطلالة", "Complete the look")}</h2>
      <Grid products={catalog.items} />
    </section>
  );
}
export function Finder() {
  const { run, t, label, collections, categories, money, config } = useShop();
  const [results, set] = useState<Product[]>();
  return (
    <section className="wrap section">
      <form
        className="stack narrow panel"
        onSubmit={(e) => {
          e.preventDefault();
          const data = fields(e.currentTarget);
          run(async () => set(await api("gift/finder", "POST", data)));
        }}
      >
        <Gift />
        <h1>{t("اختاري الهدية", "Find a gift")}</h1>
        <label>
          {t("بتحب تلبس إيه؟", "Favorite piece?")}
          <select name="category">
            {categories.map((x) => (
              <option key={x.id} value={x.slug}>
                {label(x)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("إيه الأقرب لذوقها؟", "Preferred style?")}
          <select name="style">
            {collections.map((x) => (
              <option key={x.id} value={x.slug}>
                {label(x)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("ميزانيتك لحد كام؟", "Your budget?")}
          <select name="budget">
            {[50000, 75000, 100000, 150000].map((n) => (
              <option key={n} value={n}>
                {money(n)}
              </option>
            ))}
          </select>
        </label>
        <button className="btn">
          {t("شوفي الاقتراحات", "Show suggestions")}
        </button>
        {config.modules.gifts && (
          <a className="under" href="/gift/builder">
            {t("أو جهّزي هديتك بنفسك", "Build your own gift")}
          </a>
        )}
      </form>
      {results && <Grid products={results} />}
    </section>
  );
}
