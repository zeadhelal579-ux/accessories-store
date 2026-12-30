// Enforce browser isolation and forward staff-only pages to Django.
export default {
  // An unset flag must compile out the local shortcut in production.
  env: { NEXT_PUBLIC_LOCAL_PREVIEW: process.env.NEXT_PUBLIC_LOCAL_PREVIEW || "" },
  poweredByHeader: false,
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; img-src 'self' https: data:; connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.facebook.com https://*.tiktok.com https://*.clarity.ms; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://connect.facebook.net https://analytics.tiktok.com https://*.clarity.ms " +
              (process.env.NODE_ENV === "development" ? "'unsafe-eval'" : "") +
              "; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return ["media", "static"].map((n) => ({
      source: "/" + n + "/:path*",
      destination:
        (process.env.API_ORIGIN || "http://127.0.0.1:8100") +
        "/" +
        n +
        "/:path*",
    }));
  },
};
