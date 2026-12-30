# LUMA | Full storefront deployment

A self-contained version of the original Next.js storefront, with its original design, fonts and product photography. The sample catalog includes products, variants, categories, collections, 27 governorates, gift options, reviews, and a populated demo account with twelve orders and 18 product listings (9 original designs and their gift editions).

## Vercel

Choose **Next.js** as the Framework Preset, repository root as Root Directory and the `frontend-deploy` production branch. Leave build, install and output settings at the Next.js defaults. No environment variables or external backend are required.

```bash
npm ci
npm run build
npm start
```

Open the storefront or click the account icon and **Enter demo account · zead**. The demo OTP is `123456`. Use coupon `LUMA10`. Browse sample orders or create an illustrative order, track it and test gift wrapping, wishlists and delivery pricing. The footer includes a reset action.

All data and changes are simulated inside the browser session. No payments, SMS, shipping or live requests are made. Use fictional contact details.
