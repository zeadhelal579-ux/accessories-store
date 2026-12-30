import { site } from "./server";
export default function robots() {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/account/",
        "/checkout",
        "/orders/",
        "/admin/",
        "/review/",
      ],
    },
    sitemap: site + "/sitemap.xml",
  };
}
