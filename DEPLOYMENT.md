# Plantstien — Deployment Guide

## Folder structure (deploy this whole folder as-is)

```
plantstien-site/
├── index.html                 ← your site, unchanged except for cart wiring
├── checkout.html               ← new: shipping form + order summary + Razorpay
├── assets/
│   ├── css/cart.css            ← new: cart drawer / toast / badge styles
│   └── js/
│       ├── cart.js              ← new: cart engine (localStorage, drawer, toasts)
│       └── checkout.js          ← new: checkout page logic + Razorpay Checkout
└── functions/
    └── api/
        ├── create-order.js      ← Cloudflare Pages Function (server-side)
        └── verify-payment.js    ← Cloudflare Pages Function (server-side)
```

Cloudflare Pages auto-detects the `functions/` folder and deploys each file
in `functions/api/` as a serverless endpoint — `functions/api/create-order.js`
becomes `POST /api/create-order`, no extra config needed.

## What changed in index.html

- Added `<link rel="stylesheet" href="assets/css/cart.css">` in `<head>`.
- Added `data-product-id="manure-1kg"` / `"manure-5kg"` to the two product cards.
- Added `<script src="assets/js/cart.js" defer></script>` before `</body>`.
- **Nothing else was touched** — no colors, fonts, spacing, sections, or
  animations were changed.

Everything else (nav, hero, reviews, blog, footer, the Web3Forms inquiry form
from before) is exactly as it was.

## One-time setup

### 1. Web3Forms (inquiry form — already wired from before)
Open `index.html`, find:
```html
<input type="hidden" name="access_key" value="YOUR_WEB3FORMS_ACCESS_KEY">
```
Replace with your real Web3Forms access key.

### 2. Razorpay public key (frontend)
Open `assets/js/checkout.js`, find near the top:
```js
const RAZORPAY_KEY_ID = 'rzp_test_YOUR_KEY_ID';
```
Replace with your Razorpay **Key ID** (public — safe in frontend code).
Use your `rzp_test_...` key while testing.

### 3. Razorpay secret key (server-side only — Cloudflare env vars)
In the Cloudflare Pages dashboard:
`Your project → Settings → Environment variables`

Add, for the **Preview** environment (used while testing):
| Variable | Value |
|---|---|
| `RAZORPAY_KEY_ID` | your `rzp_test_...` key ID |
| `RAZORPAY_KEY_SECRET` | your test **secret** key |

Add the same two variables again for the **Production** environment once
you're ready to go live, using your `rzp_live_...` key ID and live secret.

The secret key is only ever read inside `functions/api/*.js`, which run on
Cloudflare's servers — it is never sent to the browser.

## Switching from Test Mode to Live Mode

1. In `assets/js/checkout.js`, change `RAZORPAY_KEY_ID` to your live key
   (`rzp_live_...`).
2. In the Cloudflare Pages **Production** environment variables, set
   `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to your live credentials.
3. Redeploy. Cloudflare automatically uses "Production" env vars for your
   production branch and "Preview" env vars for preview/branch deployments —
   so you can keep testing on a preview URL with test keys while production
   runs live, without touching code.

## How the payment flow works

1. Shopper fills the shipping form on `checkout.html` and clicks **Pay**.
2. `checkout.js` calls `POST /api/create-order` with the order total.
3. `functions/api/create-order.js` calls Razorpay's Orders API using your
   secret key (server-side) and returns the order id to the browser.
4. `checkout.js` opens Razorpay Checkout with that order id.
5. On payment, Razorpay calls back into `checkout.js` with a payment id,
   order id, and signature.
6. `checkout.js` calls `POST /api/verify-payment` with those three values.
7. `functions/api/verify-payment.js` recomputes the expected signature with
   your secret key and compares it — only a match is treated as verified.
8. Only after verification does the page show the confirmation screen and
   clear the cart.

No secret ever leaves Cloudflare's servers; the browser only ever sees the
public Key ID and the order id.

## Cart behavior

- Cart persists in `localStorage` under the key `plantstien_cart`.
- Adding a product already in the cart bumps its quantity instead of
  duplicating the line.
- The nav cart icon shows a live count badge and opens a slide-out drawer
  (no page navigation).
- **Buy Now** skips the cart entirely — it stores a single item in
  `sessionStorage` and sends the shopper straight to
  `checkout.html?mode=buynow`.

## Testing before going live

Razorpay Test Mode (`rzp_test_...` keys) lets you complete full payments
using their published test card numbers, without moving real money — this
is the recommended way to test the entire flow above end-to-end before
switching to live keys.

## What I verified myself vs. what you should verify

I tested, end-to-end, in a sandboxed browser: cart add/remove/qty math,
duplicate-prevention, localStorage persistence, the drawer UI, Buy Now
bypassing the cart, checkout order-summary totals, native form validation,
the `create-order` request being sent correctly, and — using a stand-in for
Razorpay's script — the full success path through to the confirmation
screen and cart clearing. I also independently verified the HMAC-SHA256
signature check in `verify-payment.js` against Node's own crypto module to
confirm it implements Razorpay's documented algorithm exactly.

What I could **not** test from here: an actual live round trip to Razorpay's
API, since my environment has no outbound network access and no real API
keys. Please run at least one full test-mode payment after deploying, before
switching to live keys.
