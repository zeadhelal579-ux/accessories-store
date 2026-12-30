# LUMA — Frontend

The full bilingual Next.js storefront for the LUMA accessories and gifts platform.

Requires Node.js 24 and npm, plus the Django API from the [backend branch](../../tree/backend).

```bash
npm ci
npm run dev
```

The API defaults to http://127.0.0.1:8100. Configure `API_ORIGIN`, `INTERNAL_SECRET` and `SITE_URL` locally as needed.

```bash
npm run check
npm run build
```

[Project overview](../../tree/main) · [Standalone demo](../../tree/frontend-deploy)
