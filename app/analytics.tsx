// Optional consent-gated integrations. Never send addresses or form values.
"use client";
import { useState, useEffect } from "react";
import { useShop } from "./shop";
type Queue = ((...args: unknown[]) => void) & {
  queue: unknown[][];
  callMethod?: (...args: unknown[]) => void;
  loaded: boolean;
  version: string;
};
type Metrics = Window & {
  dataLayer?: unknown[];
  fbq?: Queue;
  ttq?: unknown[];
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[][] };
};
const load = (src: string) => {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
};
function google(...args: unknown[]) {
  (window as Metrics).dataLayer?.push(arguments);
}
function init(ids: Record<string, string>, publicPage: boolean) {
  const w = window as Metrics;
  if (ids.GA4_ID) {
    w.dataLayer = [];
    google("js", new Date());
    google("config", ids.GA4_ID, { send_page_view: publicPage });
    load("https://www.googletagmanager.com/gtag/js?id=" + ids.GA4_ID);
  }
  if (ids.META_PIXEL) {
    const q: Queue = Object.assign(
      (...args: unknown[]) => {
        if (q.callMethod) q.callMethod(...args);
        else q.queue.push(args);
      },
      { queue: [] as unknown[][], loaded: true, version: "2.0" },
    );
    w.fbq = q;
    q("init", ids.META_PIXEL);
    if (publicPage) q("track", "PageView");
    load("https://connect.facebook.net/en_US/fbevents.js");
  }
  if (ids.TIKTOK_PIXEL) {
    w.ttq = [];
    if (publicPage) w.ttq.push(["page"]);
    load(
      "https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=" +
        ids.TIKTOK_PIXEL +
        "&lib=ttq",
    );
  }
  if (publicPage && ids.CLARITY_ID) {
    w.clarity = (...a) => {
      if (w.clarity) (w.clarity.q ??= []).push(a);
    };
    load("https://www.clarity.ms/tag/" + ids.CLARITY_ID);
  }
}
export function track(
  event: "ViewContent" | "AddToCart" | "InitiateCheckout" | "Purchase",
  price?: number,
  number?: string,
) {
  const w = window as Metrics;
  if (localStorage.getItem("analytics") !== "yes") return;
  const eventId = number ? "purchase:" + number : crypto.randomUUID();
  if (number && localStorage.getItem(eventId)) return;
  const params = {
    currency: "EGP",
    value: price === undefined ? undefined : price / 100,
  };
  google(
    "event",
    {
      ViewContent: "view_item",
      AddToCart: "add_to_cart",
      InitiateCheckout: "begin_checkout",
      Purchase: "purchase",
    }[event],
    { ...params, transaction_id: number },
  );
  w.fbq?.("track", event, params, { eventID: eventId });
  w.ttq?.push(["track", event, params, { event_id: eventId }]);
  if (number) localStorage.setItem(eventId, "1");
}
export function Consent() {
  const { config, t, path, product } = useShop();
  const [show, set] = useState(false);
  const enabled = Object.values(config.analytics).some(Boolean);
  useEffect(() => {
    if (!enabled) return;
    const choice = localStorage.getItem("analytics");
    if (!choice) set(true);
    if (
      choice === "yes" &&
      !path.startsWith("review/") &&
      !path.startsWith("account/") &&
      path !== "track"
    ) {
      init(config.analytics, !path || !!product || path.startsWith("c/"));
      if (product) track("ViewContent", product.variants[0].price);
      if (path === "checkout") track("InitiateCheckout");
    }
  }, []);
  if (!enabled) return null;
  function choose(value: string) {
    localStorage.setItem("analytics", value);
    location.reload();
  }
  return show ? (
    <div className="panel consent">
      <p>
        {t(
          "تسمحي بقياس الزيارات والمشتريات لتحسين المتجر والإعلانات؟",
          "Allow analytics and advertising measurement for visits and purchases?",
        )}
      </p>
      <div className="links">
        <button className="chip" onClick={() => choose("no")}>
          {t("رفض", "Decline")}
        </button>
        <button className="btn" onClick={() => choose("yes")}>
          {t("موافقة", "Allow")}
        </button>
      </div>
    </div>
  ) : (
    <button onClick={() => set(true)}>
      {t("إعدادات الخصوصية", "Privacy preferences")}
    </button>
  );
}
