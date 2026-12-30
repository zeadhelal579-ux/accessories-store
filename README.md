# LUMA | Accessories & Gifts Store

A bilingual e-commerce platform for Egyptian accessories and gift retailers, with an Arabic RTL and English storefront, inventory management, order tracking and staff administration.

## Features

- Product catalog, variants, search, filters and wishlists.
- Guest shopping cart, coupons, gift wrapping and personalized cards.
- Checkout, shipping fees, order confirmation and tracking.
- Mobile-number sign-in, customer addresses and order history.
- Django administration for products, inventory, orders, staff and reports.
- Optional Paymob, WhatsApp, Bosta, analytics and object storage integrations.

## Architecture

| Layer | Technologies |
| --- | --- |
| Storefront | Next.js, React, TypeScript, Tailwind CSS |
| API and admin | Python, Django, Django REST Framework |
| Database | PostgreSQL, SQLite (local demo) |
| Jobs | Celery, Redis / Valkey |
| Infrastructure | Docker Compose, Caddy |
| Public demo | HTML, CSS, JavaScript, Vercel |

The storefront communicates with Django through the Next.js API proxy. The backend calculates prices, manages stock reservations and processes order state transitions.

## Repository branches

| Branch | Contents |
| --- | --- |
| [main](../../tree/main) | Project overview |
| [frontend](../../tree/frontend) | Full Next.js storefront source |
| [backend](../../tree/backend) | Django backend, documentation, tests and infrastructure |
| [frontend-deploy](../../tree/frontend-deploy) | Independent interactive demo ready for Vercel |

## Try the demo

Open [frontend-deploy](../../tree/frontend-deploy). Select **zead** to try sample products, cart, delivery fees, order confirmation and inventory updates.

On Vercel choose the repository and production branch `frontend-deploy`, Root Directory `.`, framework **Other**, and Output Directory `public`. The included `vercel.json` specifies static hosting configuration. The demo uses fictional data and browser session storage.

## Development

For full local development, combine the storefront from the frontend branch inside `front-end/` with the backend branch's original project layout. See the backend branch README for setup, integration and production deployment instructions.

## العربية

لوما متجر إلكتروني للإكسسوارات والهدايا يدعم العربية والإنجليزية، ويضم كتالوج المنتجات والسلة وتخصيص الهدايا وحساب الشحن وتتبع الطلبات، بالإضافة إلى لوحة إدارة للمخزون والعملاء والتقارير. نسخة العرض تعمل مباشرة على المتصفح ببيانات افتراضية.
