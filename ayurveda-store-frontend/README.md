# AyurVeda Store — Storefront

Next.js 16 (App Router) + React 19 + Tailwind v4. Reads everything from the
[backend API](../ayurveda-store-backend/README.md); nothing is hard-coded.

## Quick start

Both servers must run.

```bash
# terminal 1 — API + CMS
cd ../ayurveda-store-backend && npm run dev     # :4000

# terminal 2 — storefront
npm install
cp .env.example .env.local      # then set REVALIDATE_SECRET to match the backend
npm run dev                     # :3000
```

| | |
|---|---|
| Storefront | http://localhost:3000 |
| CMS | http://localhost:4000/admin (`admin@ayurveda.com` / `Admin@12345`) |

## Verify it works

```bash
npm run check      # 24 route checks against the live API
npm run lint
npx tsc --noEmit
npm run build
```

`npm run check` asserts more than a 200: each page must contain data that came
from the database, so a page silently falling back to placeholder copy fails.

> Do not run `next build` while `next dev` is running — they share `.next` and
> the dev server starts serving stale output. Stop dev first, or build into a
> separate checkout.

## Routes

| Route | Rendering | Source |
|---|---|---|
| `/` | Static, 30s | `content/blocks/home` + `products/featured` |
| `/products` | Dynamic | `products` with URL-driven filters |
| `/products/[slug]` | Dynamic | `products/:slug` + reviews + related |
| `/blog` | Dynamic | `blog` with category/tag filters |
| `/blog/[slug]` | Dynamic | `blog/:slug` |
| `/about` | Static, 60s | `content/blocks/about` + `content/pages/about` |
| `/contact` | Static, 60s | settings + `content/faqs` |
| `/[slug]` | Dynamic | `content/pages/:slug` — privacy, shipping, returns, faq |
| `/cart`, `/checkout` | Client | `cart` (cookie-scoped, never cached) |
| `/orders/confirmation`, `/track` | Client | checkout response / `orders/track` |
| `/login`, `/register`, `/account` | Client | `auth/*`, `orders`, `users/wishlist` |

## How it is put together

```
lib/
  api.ts        fetch wrapper: unwraps the { success, data } envelope,
                always sends credentials, throws ApiRequestError
  queries.ts    every server-side read, with its cache window and tag
  content.ts    safe readers for CMS blocks — never render undefined
  types.ts      API payload types
  icons.tsx     CMS icon-name → lucide component (explicit allow-list)
  format.ts     currency/date formatting
components/
  ui/           Button, Badge, Field, StarRating, Pagination, Prose, …
  layout/       Header, Footer, AnnouncementBar, NewsletterForm
  product/      ProductCard, filters, gallery, review form
  cart/         CartProvider, line item, coupon, order summary
  auth/         AuthProvider
```

### Three decisions worth knowing

**Filter state lives in the URL, not in component state.** `/products?category=
skin-care&maxPrice=300&sort=price_asc` is shareable, bookmarkable and survives
the back button — and it lets the listing stay a server component. The filter
widgets are small client components that only write to the URL.

**Prices are never recomputed on the client.** The server owns the order of
operations (discount → tax on the discounted base → free-shipping threshold).
`OrderSummary` renders the `totals` object verbatim, which is the only way to
guarantee the cart total equals the amount charged.

**The access token is held in memory, never in `localStorage`.** The durable
half of the session is an httpOnly refresh cookie that JavaScript cannot read;
`AuthProvider` exchanges it for a fresh access token on mount and on a timer.

See [`app/ROUTING-NOTES.md`](./app/ROUTING-NOTES.md) for why there is no root
`loading.tsx` — it silently turned every 404 into a 200.

## Editing the site

Almost all copy is editable at `/admin` with no deploy:

| Change | Where |
|---|---|
| Hero text, feature cards, stats | CMS → Site content → home |
| Founder bio, values | CMS → Site content → about |
| Header/footer menus | CMS → Navigation |
| Store name, phone, currency, shipping | CMS → Settings |
| Privacy / Shipping / Returns / FAQ | CMS → Pages, CMS → FAQs |
| Announcement bar | CMS → Settings → announcement |

Saving calls this app's `/api/revalidate` webhook, so changes appear on the next
reload rather than after the cache window. That needs `REVALIDATE_SECRET` to
match on both sides; without it the time-based windows still apply.

## Deployment notes

- Set `NEXT_PUBLIC_API_URL` to the public API origin.
- Add the storefront origin to the backend's `CORS_ORIGINS`.
- **If the storefront and API are on different domains**, set
  `COOKIE_SAMESITE=none` on the backend and serve both over HTTPS — otherwise
  the browser will not send the cart and session cookies at all. Same
  registrable domain (including localhost) needs no change.
- Add the API host to `images.remotePatterns` if uploads move to a CDN.
