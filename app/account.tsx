// Customer identity, private order history, tracking and after-sales forms.
"use client";
import { useEffect, useState } from "react";
import { api, fields, go, useShop } from "./shop";
import type { Address, Line, Order } from "./types";
import { Lines, AddressFields } from "./checkout";
import { track } from "./analytics";
import { enterDemo } from "./demo-session";
function Login() {
  const { run, t, busy } = useShop();
  const [phone, set] = useState(""),
    [demo, code] = useState("");
  return (
    <form
      className="narrow panel stack"
      onSubmit={(e) => {
        e.preventDefault();
        const d = fields(e.currentTarget);
        run(async () => {
          if (!phone) {
            const r = await api<{ demo_code?: string }>(
              "auth/otp/request",
              "POST",
              d,
            );
            set(String(d.phone));
            code(r.demo_code || "");
          } else {
            await api("auth/otp/verify", "POST", { phone, code: d.code });
            go("/account/orders");
          }
        });
      }}
    >
      <h1>{t("تسجيل الدخول", "Sign in")}</h1>
      {!phone ? (
        <label>
          {t("رقم الموبايل", "Mobile")}
          <input
            type="tel"
            name="phone"
            dir="ltr"
            required
            autoComplete="tel"
            placeholder="01XXXXXXXXX"
          />
        </label>
      ) : (
        <>
          <label>
            {t("كود التحقق", "Verification code")}
            <input
              name="code"
              inputMode="numeric"
              required
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
            />
          </label>
          {demo && (
            <p data-testid="demo">
              {t("كود للتجربة المحلية فقط", "Local demo only")} <b>{demo}</b>
            </p>
          )}
          <button type="button" onClick={() => set("")}>
            {t("تغيير الرقم", "Change number")}
          </button>
        </>
      )}
      <button className="btn" disabled={busy}>
        {phone ? t("دخول", "Sign in") : t("إرسال الكود", "Send code")}
      </button>
      <button className="btn" type="button" onClick={() => { enterDemo(); go("/account/orders"); }}>
        {t("دخول حساب العرض · zead", "Enter demo account · zead")}
      </button>
      <p>{t("استخدمي بيانات افتراضية فقط. لا يتم إرسال أي رسائل.", "Use fictional data only. No messages are sent.")}</p>
    </form>
  );
}
function Addresses() {
  const { run, t, busy } = useShop();
  const [list, set] = useState<Address[]>([]),
    [gov, setGov] = useState(0),
    [editing, edit] = useState<Address>();
  useEffect(() => {
    run(async () => set(await api("me/addresses")));
  }, []);
  return (
    <div className="stack">
      {list.map((a) => (
        <div key={a.id} className="row panel">
          <span>
            {a.data.governorate} · {a.data.street}
          </span>
          <button
            onClick={() => {
              edit(a);
              setGov(a.data.governorate_id);
            }}
          >
            {t("تعديل", "Edit")}
          </button>
          <button
            onClick={() =>
              run(async () => set(await api("me/addresses/" + a.id, "DELETE")))
            }
          >
            {t("حذف", "Delete")}
          </button>
        </div>
      ))}
      <form
        className="stack"
        key={editing?.id || 0}
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget,
            d = fields(form);
          run(async () => {
            set(
              await api(
                "me/addresses" + (editing ? "/" + editing.id : ""),
                editing ? "PATCH" : "POST",
                d,
              ),
            );
            edit(undefined);
            form.reset();
            setGov(0);
          });
        }}
      >
        <AddressFields gov={gov} setGov={setGov} initial={editing?.data} />
        <button className="btn" disabled={busy}>
          {t("حفظ العنوان", "Save address")}
        </button>
      </form>
    </div>
  );
}
export function Account() {
  const { t, path, user, run, notify } = useShop();
  const [orders, set] = useState<Order[]>([]),
    [rewards, save] = useState<
      { code: string; percent: number; share?: boolean }[]
    >([]);
  useEffect(() => {
    if (user?.phone && ["account/orders", "account/login"].includes(path))
      run(async () => {
        set(await api("me/orders"));
        save(await api("me/rewards"));
      });
  }, [user, path]);
  if (!user) return <div className="narrow">…</div>;
  if (!user.phone) return <Login />;
  return (
    <section className="narrow stack">
      <div className="links">
        <a href="/account/orders">{t("طلباتي", "Orders")}</a>
        <a href="/account/addresses">{t("عناويني", "Addresses")}</a>
        <a href="/account/profile">{t("حسابي", "Profile")}</a>
        <button
          onClick={() =>
            run(async () => {
              await api("auth/logout", "POST");
              go("/");
            })
          }
        >
          {t("خروج", "Log out")}
        </button>
      </div>
      {path === "account/addresses" ? (
        <Addresses />
      ) : path === "account/profile" ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const d = fields(e.currentTarget);
            run(async () => {
              await api("me", "PATCH", {
                name: d.name,
                marketing: !!d.marketing,
              });
              notify(t("اتحفظ", "Saved"));
            });
          }}
        >
          <span dir="ltr">{user.phone}</span>
          <label>
            {t("الاسم", "Name")}
            <input
              name="name"
              minLength={2}
              required
              defaultValue={user.name}
            />
          </label>
          <label className="inline">
            <input
              type="checkbox"
              name="marketing"
              defaultChecked={user.marketing}
            />
            {t("رسائل العروض", "Offers")}
          </label>
          <button className="btn">{t("حفظ", "Save")}</button>
        </form>
      ) : path.startsWith("account/orders/") ? (
        <OrderScreen mine />
      ) : (
        <>
          <h1>{t("طلباتي", "My orders")}</h1>
          {orders.length === 0 && <p>{t("لسه مفيش طلبات", "No orders yet")}</p>}
          {orders.map((o) => (
            <a
              href={"/account/orders/" + o.number}
              className="row panel"
              key={o.number}
            >
              {o.number}
              <Status status={o.status} />
            </a>
          ))}
          {rewards.map((r) => (
            <p key={r.code}>
              {r.share
                ? t(
                    "كود لصديق على أول طلب",
                    "Share with a friend for their first order",
                  )
                : t("مكافأة", "Reward")}{" "}
              {r.percent}% · {r.code}
            </p>
          ))}
        </>
      )}
    </section>
  );
}
function Status({ status }: { status: string }) {
  const { t } = useShop();
  const names: Record<string, string> = {
    awaiting_payment: "بانتظار الدفع",
    awaiting_confirmation: "بانتظار التأكيد",
    confirmed: "مؤكد",
    preparing: "قيد التجهيز",
    shipped: "اتشحن",
    delivered: "تم التسليم",
    returned: "مرتجع",
    cancelled: "ملغي",
  };
  return <b>{t(names[status], status.replaceAll("_", " "))}</b>;
}
function Timeline({ order }: { order: Order }) {
  const { english, t } = useShop();
  return (
    <div className="stack">
      <strong dir="ltr">{order.number}</strong>
      {order.timeline.map((x) => (
        <div key={x.status} className="row">
          <Status status={x.status} />
          <time>
            {new Date(x.time).toLocaleString(english ? "en-GB" : "ar-EG")}
          </time>
        </div>
      ))}
      {order.tracking && (
        <p>
          {t("رقم الشحنة", "Shipment")} {order.tracking}
        </p>
      )}
    </div>
  );
}
export function Tracking() {
  const { run, t, busy } = useShop();
  const [order, set] = useState<Order>();
  return (
    <div className="narrow stack">
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          const q = fields(e.currentTarget);
          set(undefined);
          run(async () => set(await api("orders/track", "POST", q)));
        }}
      >
        <h1>{t("تتبّع طلبك", "Track order")}</h1>
        <label>
          {t("رقم الطلب", "Order number")}
          <input name="number" required />
        </label>
        <label>
          {t("رقم الموبايل", "Mobile")}
          <input name="phone" type="tel" required dir="ltr" />
        </label>
        <button className="btn" disabled={busy}>
          {t("تتبّع", "Track")}
        </button>
      </form>
      {order && <Timeline order={order} />}
    </div>
  );
}
export function OrderScreen({ mine = false }: { mine?: boolean }) {
  const { run, path, t, money, query, busy, config } = useShop();
  const number =
    path === "payment/result" ? query.number : path.split("/")[mine ? 2 : 1];
  const [o, set] = useState<Order>();
  useEffect(() => {
    run(async () =>
      set(
        await api((mine ? "me/" : "") + "orders/" + encodeURIComponent(number)),
      ),
    );
  }, [number]);
  useEffect(() => {
    if (
      o &&
      !mine &&
      (o.paid || o.method === "cod") &&
      o.status !== "cancelled"
    )
      track("Purchase", o.total, o.number);
  }, [o, mine]);
  if (!o)
    return (
      <div className="narrow">
        <a href="/track">{t("تتبّع طلبك", "Track your order")}</a>
      </div>
    );
  return (
    <div className="narrow panel stack">
      <h1>
        {mine
          ? t("تفاصيل الطلب", "Order details")
          : o.status === "awaiting_payment"
            ? t("إتمام الدفع", "Payment")
            : o.status === "cancelled"
              ? t("طلب ملغي", "Cancelled")
              : t("استلمنا طلبك", "Order received")}
      </h1>
      <Timeline order={o} />
      <Lines items={o.items} />
      <strong className="row">
        {t("الإجمالي", "Total")}
        <span>{money(o.total)}</span>
      </strong>
      {o.status === "awaiting_confirmation" && (
        <p>
          {t(
            "احتفظي برقم الطلب. هنراجع التفاصيل معاكِ قبل الشحن.",
            "Keep your order number. We will confirm before shipping.",
          )}
        </p>
      )}
      {o.status === "awaiting_payment" &&
        !mine &&
        (o.method === "instapay_manual" ? (
          o.submitted ? (
            <p>{t("الإيصال قيد المراجعة", "Proof under review")}</p>
          ) : (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                run(async () =>
                  set(
                    await api(
                      "orders/" + number + "/transfer-proof",
                      "POST",
                      d,
                    ),
                  ),
                );
              }}
            >
              <p>InstaPay · {config.instapay_handle}</p>
              <label>
                {t("رقم التحويل", "Reference")}
                <input name="reference" maxLength={64} />
              </label>
              <label>
                {t("أو صورة الإيصال", "Or receipt image")}
                <input
                  type="file"
                  name="proof_image"
                  accept="image/png,image/jpeg,image/webp"
                />
              </label>
              <button disabled={busy} className="btn">
                {t("إرسال", "Submit")}
              </button>
            </form>
          )
        ) : (
          <button
            className="btn"
            disabled={busy}
            onClick={() =>
              run(async () =>
                go(
                  (
                    await api<{ url: string }>(
                      "orders/" + number + "/payment/start",
                      "POST",
                    )
                  ).url,
                ),
              )
            }
          >
            {t("الدفع الآن", "Pay now")}
          </button>
        ))}
      {mine && o.status === "awaiting_payment" && (
        <a className="btn" href={"/orders/" + number + "/pay"}>
          {t("استكمال الدفع", "Resume payment")}
        </a>
      )}
      {mine && (
        <button
          className="chip"
          onClick={() =>
            run(async () => {
              for (const item of o.items)
                await api("cart/items", "POST", {
                  variant_id: item.id,
                  quantity: item.quantity,
                });
              go("/cart");
            })
          }
        >
          {t("إعادة الطلب", "Order again")}
        </button>
      )}
      {mine && o.review_token && config.modules.reviews && (
        <a className="under" href={"/review/" + o.review_token}>
          {t("تقييم القطع", "Review items")}
        </a>
      )}
      {mine &&
        o.status === "delivered" &&
        (o.returned ? (
          t("تم تسجيل طلب الاسترجاع", "Return requested")
        ) : (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const d = fields(e.currentTarget);
              run(async () =>
                set(
                  await api("me/orders/" + number + "/return", "POST", {
                    reason: d.reason,
                    exchange: !!d.exchange,
                  }),
                ),
              );
            }}
          >
            <label>
              {t("سبب الاسترجاع", "Return reason")}
              <input name="reason" minLength={3} required />
            </label>
            <label className="inline">
              <input type="checkbox" name="exchange" />
              {t("عايزة استبدال", "Exchange")}
            </label>
            <button className="chip">{t("تقديم طلب", "Request return")}</button>
          </form>
        ))}
      <a className="btn" href="/">
        {t("العودة للمتجر", "Back to store")}
      </a>
    </div>
  );
}
export function ReviewForm() {
  const { run, t, path, label } = useShop();
  const token = path.split("/")[1];
  const [items, set] = useState<Line[]>([]),
    [done, sent] = useState(false);
  useEffect(() => {
    run(async () =>
      set(await api("reviews/prepare?token=" + encodeURIComponent(token))),
    );
  }, [token]);
  return (
    <form
      className="narrow panel stack"
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        d.set("token", token);
        run(async () => {
          await api("reviews", "POST", d);
          sent(true);
        });
      }}
    >
      <h1>{t("تقييم القطع", "Reviews")}</h1>
      <label>
        {t("القطعة", "Piece")}
        <select name="product_id">
          {items.map((i) => (
            <option key={i.id} value={i.product_id}>
              {label(i)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("التقييم", "Rating")}
        <select name="rating">
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <label>
        {t("رأيك", "Comments")}
        <textarea name="text" required minLength={2} maxLength={800} />
      </label>
      <label>
        {t("صورة", "Photo")}
        <input
          name="photo"
          type="file"
          accept="image/jpeg,image/webp,image/png"
        />
      </label>
      <button className="btn">{t("إرسال", "Submit")}</button>
      {done && (
        <p>{t("شكرًا! تقييمك قيد المراجعة", "Thanks! Pending moderation.")}</p>
      )}
    </form>
  );
}
