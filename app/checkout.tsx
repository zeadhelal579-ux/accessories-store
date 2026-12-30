// Guest checkout and server-priced basket.
"use client";
import { useEffect, useState, useRef } from "react";
import { Trash2 } from "lucide-react";
import { api, fields, go, useShop } from "./shop";
import type { Address, Order, Line, Cart } from "./types";
export function Lines({
  items,
  edit = false,
}: {
  items: Line[];
  edit?: boolean;
}) {
  const { t, label, money, setCart, run, busy } = useShop();
  function change(id: number, quantity: number) {
    run(async () =>
      setCart(
        await api("cart/items/" + id, quantity ? "PATCH" : "DELETE", {
          quantity,
        }),
      ),
    );
  }
  return items.map((x) => (
    <div className="line" key={x.id}>
      <img src={x.image} alt="" />
      <div className="grow">
        <a href={"/p/" + x.slug}>{label(x)}</a>
        <p>
          {x.size} × {x.quantity}
        </p>
        {edit && (
          <div className="inline">
            <div className="stepper">
              <button
                disabled={busy || x.quantity === 1}
                onClick={() => change(x.id, x.quantity - 1)}
              >
                −
              </button>
              {x.quantity}
              <button
                disabled={busy}
                onClick={() => change(x.id, x.quantity + 1)}
              >
                +
              </button>
            </div>
            <button
              aria-label={t("حذف", "Delete")}
              onClick={() => change(x.id, 0)}
            >
              <Trash2 size={17} />
            </button>
          </div>
        )}
      </div>
      <b>{money(x.price * x.quantity)}</b>
    </div>
  ));
}
export function Wrapping() {
  const { t, label, money, cart, gifts, run, setCart, busy, notify } =
    useShop();
  if (!cart || !gifts.boxes.length) return null;
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const d = fields(e.currentTarget);
        run(async () => {
          setCart(await api("cart/gift", "PUT", d));
          notify(t("اتحفظ اختيارك", "Wrapping saved"));
        });
      }}
    >
      <label>
        {t("تغليف هدية", "Gift wrapping")}
        <select name="gift_id" defaultValue={cart.gift_id || ""}>
          <option value="">{t("بدون تغليف", "No wrapping")}</option>
          {gifts.boxes.map((g) => (
            <option key={g.id} value={g.id}>
              {label(g)} · {money(g.price)} · {g.capacity} {t("قطع", "pieces")}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("تصميم الكارت", "Card design")}
        <select name="card_id" defaultValue={cart.card_id || ""}>
          <option value="">{t("كارت سادة", "Plain card")}</option>
          {gifts.cards.map((c) => (
            <option key={c.id} value={c.id}>
              {label(c)} · {money(c.price)}
            </option>
          ))}
        </select>
      </label>
      <textarea
        name="message"
        defaultValue={cart.message}
        aria-label={t("رسالة الهدية", "Card message")}
        maxLength={250}
        placeholder={t("رسالة على الكارت", "Card message")}
      />
      <button disabled={busy} className="chip">
        {t("حفظ التغليف", "Save wrapping")}
      </button>
    </form>
  );
}
function Totals({ gov }: { gov?: number }) {
  const { cart, config, t, money, govs } = useShop();
  if (!cart) return null;
  const { subtotal, discount, wrapping } = cart.totals;
  const left = Math.max(config.free_shipping - subtotal + discount, 0);
  const fee = left ? govs.find((x) => x.id === gov)?.fee || 0 : 0;
  return (
    <div className="stack totals">
      <div className="row">
        {t("قيمة القطع", "Subtotal")}
        <span>{money(subtotal)}</span>
      </div>
      {discount > 0 && (
        <div className="row">
          {t("خصم", "Discount")}
          <span>− {money(discount)}</span>
        </div>
      )}
      {wrapping > 0 && (
        <div className="row">
          {t("تغليف", "Wrapping")}
          <span>{money(wrapping)}</span>
        </div>
      )}
      <div className="row">
        {t("الشحن", "Delivery")}
        <span>
          {!left
            ? t("مجاني", "Free")
            : gov
              ? money(fee)
              : t("حسب المحافظة", "At checkout")}
        </span>
      </div>
      <strong className="row">
        {t("الإجمالي", "Total")}
        <span>{money(subtotal - discount + wrapping + fee)}</span>
      </strong>
      {left > 0 && (
        <p>
          {t("فاضل ", "Add ")}
          {money(left)}
          {t(" للشحن المجاني", " for free shipping")}
        </p>
      )}
      {cart.unavailable && (
        <p role="alert">
          {t(
            "قطعة غير متاحة. راجعي السلة أو امسحيها.",
            "A piece is unavailable. Review or clear your bag.",
          )}
        </p>
      )}
      {cart.coupon && !cart.coupon_valid && (
        <p>{t("احذفي الكوبون غير الصالح", "Remove invalid coupon")}</p>
      )}
    </div>
  );
}
function Empty() {
  const { t, cart } = useShop();
  return (
    <div className="narrow empty">
      {cart ? (
        <>
          <h1>{t("السلة فاضية", "Your bag is empty")}</h1>
          <a className="btn" href="/c/all">
            {t("ابدئي التسوق", "Shop now")}
          </a>
        </>
      ) : (
        t("جارٍ التحميل…", "Loading…")
      )}
    </div>
  );
}
export function Basket() {
  const { cart, t, setCart, run, busy, govs, label } = useShop();
  const [gov, set] = useState(0);
  if (!cart?.items.length && !cart?.unavailable) return <Empty />;
  if (!cart) return null;
  return (
    <section className="wrap section">
      <h1>{t("سلة التسوق", "Your bag")}</h1>
      <div className="split">
        <div className="stack">
          <Lines items={cart.items} edit />
          {cart.unavailable && (
            <button
              className="under"
              onClick={() =>
                run(async () => setCart(await api("cart", "DELETE")))
              }
            >
              {t("تفريغ السلة", "Clear bag")}
            </button>
          )}
          <Wrapping />
        </div>
        <div className="panel stack">
          <h2>{t("ملخص الطلب", "Order summary")}</h2>
          <form
            className="inline"
            onSubmit={(e) => {
              e.preventDefault();
              const d = fields(e.currentTarget);
              run(async () =>
                setCart(
                  await api("cart/coupon", cart.coupon ? "DELETE" : "POST", d),
                ),
              );
            }}
          >
            <input
              key={cart.coupon}
              name="code"
              required
              readOnly={!!cart.coupon}
              defaultValue={cart.coupon}
              aria-label={t("كود خصم", "Coupon")}
              placeholder={t("كود خصم", "Coupon")}
            />
            <button disabled={busy} className="chip">
              {cart.coupon ? t("إزالة", "Remove") : t("تطبيق", "Apply")}
            </button>
          </form>
          <select
            aria-label={t("تقدير الشحن", "Estimate delivery")}
            onChange={(e) => set(+e.target.value)}
          >
            <option value="">{t("تقدير الشحن", "Estimate delivery")}</option>
            {govs.map((g) => (
              <option key={g.id} value={g.id}>
                {label(g)}
              </option>
            ))}
          </select>
          <Totals gov={gov} />
          <button
            className="btn"
            disabled={
              busy || cart.unavailable || (!!cart.coupon && !cart.coupon_valid)
            }
            onClick={() => go("/checkout")}
          >
            {t("إتمام الطلب", "Checkout")}
          </button>
        </div>
      </div>
    </section>
  );
}
export function AddressFields({
  gov,
  setGov,
  initial,
}: {
  gov: number;
  setGov: (n: number) => void;
  initial?: Address["data"];
}) {
  const { t, label, govs } = useShop();
  const region = govs.find((g) => g.id === gov);
  return (
    <>
      <label>
        {t("المحافظة", "Governorate")}
        <select
          name="governorate_id"
          required
          value={gov || ""}
          onChange={(e) => setGov(+e.target.value)}
        >
          <option value="">{t("اختاري المحافظة", "Choose governorate")}</option>
          {govs.map((g) => (
            <option value={g.id} key={g.id}>
              {label(g)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("المنطقة", "Area")}
        <select
          key={gov}
          name="area_id"
          required
          defaultValue={initial?.area_id || ""}
        >
          <option value="">{t("اختاري المنطقة", "Choose area")}</option>
          {region?.areas.map((a) => (
            <option value={a.id} key={a.id}>
              {label(a)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("العنوان بالتفصيل", "Full address")}
        <input
          name="street"
          required
          minLength={3}
          maxLength={255}
          defaultValue={initial?.street}
          autoComplete="street-address"
        />
      </label>
      <label>
        {t("علامة مميزة", "Landmark")}
        <input
          name="landmark"
          required
          minLength={2}
          maxLength={150}
          defaultValue={initial?.landmark}
        />
      </label>
      {region && (
        <p>
          {t("التوصيل خلال ", "Delivery in ")}
          {region.days}
          {t(" أيام عمل بعد التأكيد", " business days after confirmation")}
        </p>
      )}
    </>
  );
}
export function Checkout() {
  const { t, user, cart, run, busy, config, govs } = useShop();
  const [gov, setGov] = useState(0),
    [addresses, setAddresses] = useState<Address[]>([]),
    [saved, setSaved] = useState(0);
  const key = useRef({ body: "", id: "" });
  useEffect(() => {
    if (user?.phone) run(async () => setAddresses(await api("me/addresses")));
  }, [user]);
  if (!cart?.items.length) return <Empty />;
  const names: Record<string, string> = {
    cod: t("الدفع عند الاستلام", "Cash on delivery"),
    instapay_manual: "InstaPay",
    card: t("بطاقة بنكية", "Card"),
    wallet: t("محفظة", "Wallet"),
    apple_pay: "Apple Pay",
    google_pay: "Google Pay",
    installment: t("تقسيط", "Installments"),
  };
  function submit(form: HTMLFormElement, cart: Cart) {
    const d = fields(form),
      { subtotal, discount, wrapping } = cart.totals;
    const expected_total =
      subtotal -
      discount +
      wrapping +
      (subtotal - discount < config.free_shipping
        ? govs.find((x) => x.id === gov)?.fee || 0
        : 0);
    const data = {
      customer: { phone: d.phone, name: d.name },
      address: saved
        ? undefined
        : {
            street: d.street,
            landmark: d.landmark,
            governorate_id: gov,
            area_id: d.area_id,
          },
      address_id: saved || undefined,
      notes: d.notes,
      payment_method: d.payment_method,
      analytics_consent: localStorage.getItem("analytics") === "yes",
      accepts_marketing: !!d.marketing,
      expected_total,
    };
    const body = JSON.stringify(data);
    if (key.current.body !== body)
      key.current = { body, id: crypto.randomUUID() };
    run(async () => {
      const o = await api<Order>("checkout", "POST", data, key.current.id);
      go("/orders/" + o.number + (o.method === "cod" ? "/thanks" : "/pay"));
    });
  }
  return (
    <section className="wrap section">
      <h1>{t("إتمام الطلب", "Checkout")}</h1>
      <p>{t("نسخة عرض — استخدمي اسم وعنوان ورقم افتراضي. لن يتم إرسال أي طلب حقيقي.", "Demo — use fictional contact details. No real order will be placed.")}</p>
      <form
        className="split"
        onSubmit={(e) => {
          e.preventDefault();
          submit(e.currentTarget, cart);
        }}
      >
        <div className="stack">
          <h2>{t("بيانات التوصيل", "Delivery details")}</h2>
          <label>
            {t("الاسم بالكامل", "Full name")}
            <input
              required
              name="name"
              autoComplete="name"
              minLength={2}
              maxLength={80}
              defaultValue={user?.name}
            />
          </label>
          <label>
            {t("رقم الموبايل", "Mobile")}
            <input
              type="tel"
              dir="ltr"
              required
              name="phone"
              autoComplete="tel"
              defaultValue={user?.phone}
              placeholder="01XXXXXXXXX"
            />
          </label>
          {!!addresses.length && (
            <label>
              {t("العناوين المحفوظة", "Saved addresses")}
              <select
                onChange={(e) => {
                  setSaved(+e.target.value);
                  setGov(
                    addresses.find((x) => x.id === +e.target.value)?.data
                      .governorate_id || 0,
                  );
                }}
              >
                <option value="">+</option>
                {addresses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.data.street}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!saved && <AddressFields gov={gov} setGov={setGov} />}
          <label>
            {t("ملاحظات (اختياري)", "Notes (optional)")}
            <textarea name="notes" maxLength={255} />
          </label>
          <label className="inline">
            <input type="checkbox" name="marketing" />
            {t("أحب أستقبل عروض", "Send me offers")}
          </label>
        </div>
        <div className="panel stack">
          <Lines items={cart.items} />
          <Totals gov={gov} />
          <h2>{t("طريقة الدفع", "Payment")}</h2>
          {config.payment_methods.map((m, i) => (
            <label key={m} className="inline">
              <input
                type="radio"
                name="payment_method"
                required
                value={m}
                defaultChecked={!i}
              />
              {names[m]}
            </label>
          ))}
          <button
            disabled={
              busy || !config.payment_methods.length || cart.unavailable
            }
            className="btn"
          >
            {busy ? "…" : t("تأكيد الطلب", "Place order")}
          </button>
        </div>
      </form>
    </section>
  );
}
