# The CMS

A server-rendered admin panel at `/admin`. Its purpose is that **the store
owner can change the site without a developer and without a redeploy**.

Sign in with the seeded credentials (shown on the login page in development):

```
http://localhost:4000/admin
admin@ayurveda.com / Admin@12345
```

## What is editable

| Section | Path | What it controls |
|---|---|---|
| Dashboard | `/admin` | Revenue, orders needing attention, low stock, best sellers, 14-day trend |
| Products | `/admin/products` | Full catalogue CRUD, images, stock, pricing, Ayurvedic detail |
| Categories | `/admin/categories` | Category tree, slugs, sort order |
| Coupons | `/admin/coupons` | Discount codes, limits, expiry |
| Orders | `/admin/orders` | Status workflow, payment, tracking, internal notes |
| Reviews | `/admin/reviews` | Moderation queue, public replies |
| **Site content** | `/admin/content` | **Hero copy, feature cards, stats, section headings** |
| Pages | `/admin/pages` | About, Privacy, Shipping, Returns, FAQ |
| Navigation | `/admin/navigation` | Header and footer menus |
| FAQs | `/admin/faqs` | Questions, answers, categories |
| Testimonials | `/admin/testimonials` | Customer quotes |
| Blog | `/admin/blog` | Posts with a draft workflow, categories, tags |
| Media | `/admin/media` | Upload library with copyable URLs |
| Messages | `/admin/messages` | Contact-form inbox |
| Subscribers | `/admin/subscribers` | Newsletter list |
| Settings | `/admin/settings` | Store identity, contact, social, commerce rules |
| Users | `/admin/users` | Staff accounts and roles (admin only) |
| Audit log | `/admin/audit` | Every CMS change, with a field-level diff (admin only) |

## How content editing works

The **Site content** screen is the heart of it. Each `content_blocks` row
declares a `block_type`, and the CMS renders the matching editor:

| `block_type` | Widget | Example |
|---|---|---|
| `text` | single-line input | `home.hero_title` |
| `textarea` | multi-line | `home.hero_subtitle` |
| `richtext` | HTML textarea | long-form sections |
| `image` | URL input with live preview | `home.hero_image` |
| `list` | JSON textarea | `home.feature_cards` |
| `json` | JSON textarea | `home.hero_primary_cta` |
| `number` / `boolean` / `url` | typed inputs | thresholds, toggles |

Because the type is **data rather than a convention**, adding a new editable
string means inserting one row — no template change, no code change.

Everything saves in one transaction. Only fields that actually changed are
written, and only changed fields are recorded in the audit diff. Invalid JSON
is **rejected with the block's name in the message**, not silently stored —
storing a string where the storefront expects an array would break the page at
render time.

### Edits are live immediately

Content reads are cached in-process for 60 seconds, so the homepage does not
re-query settings on every request. Every CMS write calls
`invalidateContentCache()`, so an admin sees their change at once rather than
up to a minute later. The TTL exists only as a backstop for multi-process
deployments, where one worker's write cannot clear another worker's memory.

This is verified end to end by the smoke test — it edits `home.hero_title`
through the CMS form and asserts `GET /api/v1/content/blocks/home` returns the
new value on the very next request.

The storefront caches API reads of its own, so every content write also pings
its `/api/revalidate` webhook (`REVALIDATE_SECRET` must match on both sides).
Without that, time-based revalidation alone gives a confusing result: the admin
saves, reloads, sees no change, reloads again and *still* sees the old copy,
because stale-while-revalidate serves the stale page once more before
refreshing. With the webhook, a save is visible on the very next reload.

> **If you run more than one Node process**, see
> [deployment](./06-deployment.md#running-more-than-one-process) — the
> in-process cache is the one piece of state that does not scale horizontally
> as written.

## Roles

| Role | Storefront | CMS | Users & audit |
|---|---|---|---|
| `customer` | ✅ | ❌ | ❌ |
| `staff` | ✅ | ✅ | ❌ |
| `admin` | ✅ | ✅ | ✅ |

A customer with valid credentials is refused at the CMS login with an explicit
message — the role check is separate from the password check.

Two safeguards prevent lockout: an admin cannot remove their own admin role or
deactivate their own account, and the system refuses any change that would
leave zero active admins.

Deactivating a user also revokes their refresh tokens, so they are signed out
everywhere immediately rather than when their access token expires.

## Safety rails

The CMS refuses actions that would quietly break the storefront, and explains
why instead of failing generically:

- **Products in an order cannot be deleted.** `order_items.product_id` is
  `ON DELETE SET NULL`, so the delete would succeed but orphan order history.
  The message directs you to deactivate instead:
  *"This product appears in 3 order(s). Deactivate it instead of deleting, so
  order history stays intact."*
- **System pages cannot be deleted**, and their slug is pinned. Privacy,
  Shipping, Returns, FAQ and About are linked from the footer; deleting one
  would leave a dead link. Set it to Draft to hide it.
- **A category with sub-categories must be emptied first**; deleting one with
  products reports how many became uncategorised.
- **A category cannot become its own ancestor** — a recursive CTE checks for
  cycles before the write.
- **Deleting a media asset still used by a product image** warns you how many
  references it had.

## Form conventions

**POST-redirect-GET throughout.** Every successful mutation redirects, so a
browser refresh cannot re-submit it. The confirmation survives the redirect in
a short-lived flash cookie rather than a server-side session — which keeps the
backend stateless and horizontally scalable, with no session store to share
between workers.

**Validation re-renders, never discards.** A rejected form comes back as `422`
with the admin's input intact and per-field errors inline. Losing a long
product description to a typo in the SKU would be unforgivable.

**Checkbox normalisation.** Unticked checkboxes are simply absent from an HTML
form body. `checkbox()` turns that quirk into a real boolean; for boolean
blocks and settings, absence is correctly read as `false` rather than
"unchanged".

**Progressive enhancement.** Every action works without JavaScript.
`admin.js` adds only conveniences: slug preview as you type (which stops the
moment you edit the slug by hand), confirm dialogs on destructive submits,
copy-to-clipboard for media URLs, filter auto-submit, and an unsaved-changes
warning.

## Audit log

Every content mutation writes to `audit_logs`: who, what, when, and a
`{ before, after }` JSONB diff reduced to **only the fields that actually
changed**. Noisy columns (`updated_at`, `view_count`, `search_document`) are
stripped so the log stays readable.

Audit writes are best-effort — a logging failure is recorded but never
propagated, because it must not fail a product save the admin already saw
succeed.

## Connecting the storefront

The CMS is only useful once the Next.js app reads from it. The frontend
currently hard-codes its copy and product list; switching it over means
replacing those literals with fetches.

One call gets the shared chrome — header, footer, announcement bar, settings:

```ts
// app/layout.tsx
const res = await fetch(`${process.env.API_URL}/api/v1/content/bootstrap`, {
  next: { revalidate: 60 },
});
const { data } = await res.json();
// data.settings    { storeName, contactEmail, announcementText, … }
// data.navigation  { header: [...], footerQuickLinks: [...], footerSupport: [...] }
// data.blocks      global blocks (footer blurb, copyright)
// data.categories  for the nav dropdown
```

Page-specific copy:

```ts
// app/page.tsx
const blocks = await fetch(`${API}/api/v1/content/blocks/home`).then(r => r.json());
// blocks.data.heroTitle, .heroSubtitle, .featureCards, .stats, …

const products = await fetch(`${API}/api/v1/products/featured`).then(r => r.json());
```

Note that the API returns **camelCase** (`heroTitle`, `shortDescription`) while
the database uses snake_case; conversion happens at the response boundary in
`utils/case.js`, so the frontend never sees snake_case.

Requests that involve the cart or session must send cookies:

```ts
fetch(`${API}/api/v1/cart`, { credentials: 'include' });
```

and the origin must be listed in `CORS_ORIGINS`.

A suggested order of work:

1. `layout.tsx` → `/content/bootstrap` (header, footer, announcement)
2. `page.tsx` → `/content/blocks/home` + `/products/featured`
3. `products/page.tsx` → `/products` with the filter bar wired to query params
4. Add `products/[slug]/page.tsx` → `/products/:slug`
5. `blog/page.tsx` → `/blog` (note: `blog/page.tsx` is currently a copy of the
   homepage and needs writing)
6. `about`, `privacy`, `shipping`, `returns`, `faq` → `/content/pages/:slug`
7. `contact/page.tsx` → `POST /contact`
8. Cart and checkout UI → `/cart` and `/orders/checkout`
