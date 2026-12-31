# API reference

Base URL: `http://localhost:4000/api/v1`

## Response envelope

Every JSON response shares one outer shape, so a client can branch on
`success` without knowing the endpoint.

```jsonc
// success
{ "success": true, "data": <payload>, "meta": { … } }   // meta only on lists

// failure
{ "success": false, "error": { "code": "…", "message": "…", "details": [ … ] } }
```

Keys are **camelCase**. The database uses snake_case; conversion happens at the
response boundary.

### Error codes

| HTTP | `code` | Meaning |
|---|---|---|
| 400 | `BAD_REQUEST` | Malformed or impossible request |
| 401 | `UNAUTHORIZED` | Missing, expired or invalid token |
| 403 | `FORBIDDEN` | Authenticated but not permitted |
| 404 | `NOT_FOUND` | No such resource |
| 409 | `CONFLICT` / `DUPLICATE_VALUE` | Already exists |
| 422 | `VALIDATION_ERROR` | Field-level failure; see `details[]` |
| 429 | `RATE_LIMITED` | Too many requests |
| 500 | `INTERNAL_ERROR` | Server fault (details withheld in production) |

### Pagination

List endpoints accept `?page=1&limit=12` (limit capped at 100) and return:

```jsonc
"meta": {
  "pagination": {
    "page": 1, "limit": 12, "total": 9, "totalPages": 1,
    "hasNextPage": false, "hasPrevPage": false
  }
}
```

### Authentication

Send the access token as a bearer header. The refresh token travels as an
httpOnly cookie, so `/auth/refresh` and all cart routes need
`credentials: 'include'`.

```
Authorization: Bearer <accessToken>
```

---

## Health and discovery

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Liveness **and** database reachability. Returns `503` with `status: "degraded"` if PostgreSQL is unreachable, so a load balancer removes the instance. |
| `GET` | `/` | Machine-readable index of endpoint groups. |

---

## Auth — `/auth`

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/register` | — | Create an account. Returns `accessToken`, sets the refresh cookie, merges any guest cart. |
| `POST` | `/auth/login` | — | Sign in. Same returns as register. |
| `POST` | `/auth/refresh` | cookie | Rotate the refresh token, issue a new access token. |
| `POST` | `/auth/logout` | cookie | Revoke this device's refresh token. |
| `GET` | `/auth/me` | bearer | Current user. |
| `PATCH` | `/auth/me` | bearer | Update name, phone, avatar. |
| `POST` | `/auth/change-password` | bearer | Change password; signs out all other devices. |
| `POST` | `/auth/logout-all` | bearer | Revoke every session. |

```bash
curl -X POST http://localhost:4000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"asha@example.com","password":"Secret123","firstName":"Asha","lastName":"Rai"}'
```

**Register / login body**

| Field | Rules |
|---|---|
| `email` | required, valid, lower-cased, ≤255 |
| `password` | 8–72 chars, ≥1 letter, ≥1 digit |
| `firstName` | required, ≤80 |
| `lastName` | optional, ≤80 |
| `phone` | optional, 7–20, `+0-9()- ` only |

---

## Products — `/products`

| Method | Path | Description |
|---|---|---|
| `GET` | `/products` | Filtered, sorted, paginated listing. |
| `GET` | `/products/featured` | Up to 8 featured products by rating. |
| `GET` | `/products/facets` | Price bounds and category counts for the filter UI. |
| `GET` | `/products/:identifier` | Detail by **slug or UUID**, with images, reviews and a rating breakdown. |
| `GET` | `/products/:identifier/related` | Up to 4 from the same category. |
| `GET` | `/products/:identifier/reviews` | Approved reviews, paginated. |
| `POST` | `/products/:identifier/reviews` | Submit a review (guests allowed). Held for moderation. |
| `POST` | `/products/:identifier/reviews/:reviewId/helpful` | Increment the helpful counter. |

### Query parameters

| Parameter | Type | Notes |
|---|---|---|
| `page`, `limit` | int | Default 1 / 12, limit max 100 |
| `sort` | enum | `featured` (default), `newest`, `oldest`, `price_asc`, `price_desc`, `rating`, `popular`, `name_asc`, `name_desc` |
| `search` | string | Full-text **and** typo-tolerant trigram match |
| `category` | string | Slug or UUID |
| `categories` | csv | `?categories=skin-care,hair-care` |
| `minPrice`, `maxPrice` | number | `422` if reversed |
| `minRating` | 0–5 | |
| `featured`, `inStock`, `onSale` | bool | `true` / `1` |

With `search` and no explicit `sort`, results are ordered by relevance.

```bash
curl "http://localhost:4000/api/v1/products?search=ashwaganda"      # finds Ashwagandha
curl "http://localhost:4000/api/v1/products?category=skin-care&maxPrice=300&sort=price_asc"
```

**Product object** — `id`, `slug`, `sku`, `name`, `shortDescription`,
`description`, `price`, `compareAtPrice`, `badge`, `stockQuantity`,
`trackInventory`, `allowBackorder`, `ratingAverage`, `reviewCount`,
`unitsSold`, `isActive`, `isFeatured`, `unitLabel`, `categoryName`,
`categorySlug`, `imageUrl`, plus derived `inStock`, `onSale`,
`discountPercent`. Detail adds `benefits[]`, `ingredients`,
`usageInstructions`, `dosage`, `weightGrams`, `images[]`, `reviews[]`,
`ratingBreakdown[]`.

---

## Categories — `/categories`

| Method | Path | Description |
|---|---|---|
| `GET` | `/categories` | Flat list **and** nested `tree`, with `productCount`. Add `?includeEmpty=false` to hide empty ones. |
| `GET` | `/categories/:identifier` | One category by slug or UUID. |
| `GET` | `/categories/:identifier/products` | Products in it; accepts all `/products` query parameters. |

---

## Cart — `/cart`

Works for signed-in users and guests. A guest is identified by the
`ayur_cart_token` cookie, minted on first write. **All requests need
`credentials: 'include'`.**

| Method | Path | Description |
|---|---|---|
| `GET` | `/cart` | Current cart. Creates nothing if empty. |
| `POST` | `/cart/items` | `{ productId, quantity }`. Adds or increases. |
| `PATCH` | `/cart/items/:itemId` | `{ quantity }`. Zero removes the line. |
| `DELETE` | `/cart/items/:itemId` | Remove a line. |
| `DELETE` | `/cart` | Empty the cart. |
| `POST` | `/cart/coupon` | `{ code }`. Validated against the current subtotal. |
| `DELETE` | `/cart/coupon` | Remove the coupon. |

Every cart response returns the full cart:

```jsonc
{
  "id": "…", "itemCount": 2, "distinctItemCount": 1,
  "items": [{
    "id": "…", "productId": "…", "slug": "shilajit-resin", "name": "Shilajit Resin",
    "unitPrice": 899, "quantity": 2, "lineTotal": 1798,
    "availableStock": 33, "exceedsStock": false, "isActive": true
  }],
  "totals": {
    "subtotal": 1798, "discountAmount": 179.8, "taxAmount": 210.37,
    "shippingAmount": 150, "totalAmount": 1978.57, "currency": "NPR",
    "taxPercent": 13, "freeShippingApplied": false,
    "freeShippingThreshold": 2000, "amountToFreeShipping": 381.8
  },
  "coupon": { "code": "WELCOME10", "discountType": "percentage", "discountValue": 10 },
  "couponError": null,
  "issues": [],
  "canCheckout": true
}
```

`issues[]` holds human-readable blockers ("Only 2 of X left in stock") and
`canCheckout` reflects them, so the UI can disable checkout and say why without
a second request.

---

## Orders — `/orders`

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/orders/checkout` | optional | Place an order from the caller's cart. |
| `POST` | `/orders/track` | — | Guest lookup; requires `orderNumber` **and** `email`. |
| `GET` | `/orders` | bearer | The customer's order history. |
| `GET` | `/orders/:id` | bearer | One order with items and status history. |
| `POST` | `/orders/:id/cancel` | bearer | Cancel before dispatch; returns stock. |

**Checkout body** — contact and address only. No prices or totals are accepted;
everything financial is recomputed server-side.

| Field | Rules |
|---|---|
| `fullName` | required, 2–120 |
| `email`, `phone` | required |
| `line1` | required, 3–200 |
| `line2`, `state`, `postalCode` | optional |
| `city` | required |
| `country` | default `Nepal` |
| `paymentMethod` | `cod` (default), `esewa`, `khalti`, `card`, `bank_transfer` |
| `note` | optional, ≤1000 |

```bash
curl -X POST http://localhost:4000/api/v1/orders/checkout -b cookies.txt \
  -H 'Content-Type: application/json' \
  -d '{"fullName":"Asha Rai","email":"asha@example.com","phone":"+977 9800000000",
       "line1":"Thamel Marg 42","city":"Kathmandu","paymentMethod":"cod"}'
```

Returns `201` with the order, including its `orderNumber` (`AYU-2026-000042`).

---

## Content — `/content`

The storefront's window onto everything the CMS controls. All read-only and
public.

| Method | Path | Description |
|---|---|---|
| `GET` | `/content/bootstrap` | **Settings + navigation + global blocks + categories in one call.** Use this in the root layout. |
| `GET` | `/content/settings` | Public settings as a flat object. Private settings are excluded. |
| `GET` | `/content/navigation` | Menus keyed by location. |
| `GET` | `/content/blocks/:page` | Content blocks for `home`, `about`, `global`, … |
| `GET` | `/content/pages` | Published pages (slug + title). |
| `GET` | `/content/pages/:slug` | One published page with its body. |
| `GET` | `/content/faqs` | Active FAQs, ordered. |
| `GET` | `/content/testimonials` | Active testimonials. |

```bash
curl http://localhost:4000/api/v1/content/blocks/home
# { "heroTitle": "Ancient Wisdom for", "heroSubtitle": "…",
#   "featureCards": [{ "icon": "Leaf", "title": "100% Natural", … }], … }
```

---

## Blog — `/blog`

| Method | Path | Description |
|---|---|---|
| `GET` | `/blog` | Published posts. `?category=`, `?tag=`, `?search=`, `?featured=true`. |
| `GET` | `/blog/categories` | Categories with published-post counts. |
| `GET` | `/blog/tags` | Top 30 tags with counts. |
| `GET` | `/blog/:slug` | One post plus up to 3 related. Drafts return `404`. |

---

## Account — `/users`

All require a bearer token and are scoped to the caller.

| Method | Path | Description |
|---|---|---|
| `GET` / `POST` | `/users/addresses` | List / create address-book entries. |
| `PATCH` / `DELETE` | `/users/addresses/:id` | Update / remove. |
| `GET` | `/users/wishlist` | Wishlist with product detail. |
| `POST` | `/users/wishlist` | `{ productId }`. Idempotent. |
| `DELETE` | `/users/wishlist/:productId` | Remove. |

---

## Forms

| Method | Path | Limit | Description |
|---|---|---|---|
| `POST` | `/contact` | 20/hr | Contact form. Has a honeypot field. |
| `POST` | `/newsletter/subscribe` | 20/hr | Idempotent — re-subscribing revives rather than errors. |
| `POST` | `/newsletter/unsubscribe` | 20/hr | Response is identical whether or not the address was listed. |

**Contact body**: `firstName` (required), `lastName`, `email` (required),
`phone`, `subject`, `message` (10–5000, required).

---

## Rate limits

| Scope | Window | Limit |
|---|---|---|
| All of `/api/v1` | 15 min | 600 |
| `/auth/login`, `/auth/register` | 15 min | 10 (keyed on email + IP) |
| Contact, newsletter, review submission | 1 hour | 20 |

Responses carry `draft-7` standard rate-limit headers. In development, set
`DISABLE_RATE_LIMIT=true` to switch limiting off.
