# Data model

27 tables, 3 reporting views, 90 indexes. Money is `NUMERIC(10,2)`
throughout — never a float, because binary floating point cannot represent
`0.10` exactly and money arithmetic must be exact. Primary keys are UUIDs
(`gen_random_uuid()`, built into PostgreSQL 13+) so ids can be generated
without a round-trip and reveal nothing about order volume.

## Entity relationships

```
                        ┌───────────┐
                        │   users   │
                        └─────┬─────┘
          ┌───────────────────┼───────────────────┬──────────────┐
          │                   │                   │              │
   ┌──────▼──────┐    ┌───────▼──────┐    ┌───────▼─────┐  ┌─────▼──────┐
   │  addresses  │    │refresh_tokens│    │   orders    │  │   carts    │
   └─────────────┘    └──────────────┘    └──────┬──────┘  └─────┬──────┘
                                                  │               │
                                   ┌──────────────┴──┐     ┌──────▼──────┐
                                   │   order_items   │     │ cart_items  │
                                   │ order_status_   │     └──────┬──────┘
                                   │    history      │            │
                                   └──────────┬──────┘            │
                                              │  (snapshot)       │ (live price)
                     ┌────────────┐           │                   │
                     │ categories │◄──────┐   │                   │
                     └────────────┘       │   │                   │
                                     ┌────┴───▼───────────────────▼──┐
                                     │          products             │
                                     └────┬──────────────────┬───────┘
                                          │                  │
                              ┌───────────▼────┐    ┌────────▼────────┐
                              │ product_images │    │     reviews     │
                              └────────────────┘    └─────────────────┘

   CMS content (independent of the catalogue):
   ┌───────────────┐ ┌───────────────┐ ┌─────────┐ ┌──────────────────┐
   │ site_settings │ │content_blocks │ │  pages  │ │ navigation_items │
   └───────────────┘ └───────────────┘ └─────────┘ └──────────────────┘
   ┌────────────┐ ┌──────────────┐ ┌──────┐ ┌──────────────┐ ┌────────────┐
   │ blog_posts │ │blog_categories│ │ faqs │ │ testimonials │ │media_assets│
   └────────────┘ └──────────────┘ └──────┘ └──────────────┘ └────────────┘
   ┌──────────────────┐ ┌────────────────────────┐ ┌────────────┐
   │ contact_messages │ │ newsletter_subscribers │ │ audit_logs │
   └──────────────────┘ └────────────────────────┘ └────────────┘
```

## The three design decisions that matter most

### 1. Orders snapshot, carts reference

This is the single most important modelling choice in the schema.

**`cart_items` stores only `product_id` and `quantity`** — no price. Prices are
joined live from `products` on every cart read. Edit a price in the CMS and
every open cart reflects it immediately. There is no stale snapshot that could
let a customer check out at yesterday's price.

**`order_items` copies everything** — `product_name`, `product_slug`,
`product_sku`, `product_image`, `unit_price`. The foreign key to `products` is
`ON DELETE SET NULL`. Rename a product, reprice it, or remove it from the
catalogue entirely, and a two-year-old order still shows exactly what was
bought at exactly what price.

The same logic applies to addresses: `orders` flattens the shipping address
into its own columns rather than referencing `addresses`, so a customer editing
their address book never rewrites where a past parcel was sent.

### 2. Three CMS content stores, chosen by shape

Content is not one thing, so it is not one table:

| Table | Shape | Holds | Why not the others |
|---|---|---|---|
| `site_settings` | `key → JSONB` | Global scalars: store name, phone, shipping threshold | A whole table per setting would be absurd; a page column would be meaningless |
| `content_blocks` | `(page, key) → JSONB` | Positional page copy: hero headline, feature cards, stats row | Needs page scoping that flat settings lack |
| `pages` | relational row | Whole documents: About, Privacy, Shipping | Needs its own slug, SEO fields and publish workflow |

JSONB for the first two means the admin can add a fourth feature card or a new
carousel slide **without a database migration**. The `block_type` column
(`text`, `textarea`, `richtext`, `image`, `list`, `json`, `number`, `boolean`,
`url`) tells the CMS which editor widget to render and the storefront how to
interpret the value — which is why the type is data rather than a convention.

`pages` stays relational because it genuinely needs the columns: a unique slug
for routing, `status` for the draft workflow, `is_system` so the CMS can refuse
to delete a page the storefront footer links to.

### 3. Denormalised caches, maintained by triggers

`products.rating_average` and `products.review_count` duplicate what could be
computed from `reviews`. That is intentional: product listings filter and sort
by rating on every page load, and an aggregate over `reviews` would be the
most expensive query in the catalogue.

The cache is maintained by `refresh_product_rating()`, an `AFTER INSERT OR
UPDATE OF rating, is_approved OR DELETE` trigger. Putting it in the database
rather than the application guarantees two things application code cannot:

- it is **atomic** with the review write — the cache can never drift
- it holds **regardless of caller**, including a manual `psql` correction

Only approved reviews count, so moderating a review moves the public score the
instant the approval commits.

## Database-enforced rules

| Object | Rule |
|---|---|
| `set_updated_at()` | Stamps `updated_at` on every table that has one |
| `assign_order_number()` | `AYU-2026-000042` from a sequence — two concurrent checkouts can never collide, which `count(*) + 1` would |
| `refresh_product_rating()` | Recomputes the rating cache from approved reviews |
| `record_order_status_change()` | Appends to `order_status_history` and stamps `shipped_at` / `delivered_at` / `cancelled_at` |
| `clear_other_default_addresses()` | Setting a new default clears the old one instead of rejecting the write |
| `clear_other_primary_images()` | Same idea for the primary product image |

### Constraints worth knowing

```sql
-- The arithmetic must always hold. Catches any pricing bug before it is stored.
CONSTRAINT orders_total_balances CHECK (
  total_amount = subtotal - discount_amount + tax_amount + shipping_amount
)

-- A line total must match its parts.
CONSTRAINT order_items_line_total_matches CHECK (line_total = unit_price * quantity)

-- A discount can never exceed what is being discounted.
CONSTRAINT orders_discount_within_subtotal CHECK (discount_amount <= subtotal)

-- A published post must have a publication date.
CONSTRAINT blog_posts_published_has_date CHECK (status <> 'published' OR published_at IS NOT NULL)
```

Partial unique indexes express "at most one of these" without a trigger:

```sql
CREATE UNIQUE INDEX addresses_one_default_per_type
  ON addresses (user_id, type) WHERE is_default;

CREATE UNIQUE INDEX product_images_one_primary
  ON product_images (product_id) WHERE is_primary;

-- A cart belongs to a user OR a guest session, never both, never neither.
CREATE UNIQUE INDEX carts_user_key    ON carts (user_id)       WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX carts_session_key ON carts (session_token) WHERE session_token IS NOT NULL;
CONSTRAINT carts_owner_required CHECK (user_id IS NOT NULL OR session_token IS NOT NULL)
```

## Search

Two complementary mechanisms, no external search service:

**Full-text** — `products.search_document` is a `GENERATED ALWAYS AS … STORED`
tsvector with weighted fields (name `A`, short description `B`, description
`C`), indexed with GIN. Being generated means it can never fall out of sync
with the row. Queries use `websearch_to_tsquery`, which accepts human phrasing
(`tulsi -oil`) without throwing on punctuation the way `to_tsquery` does.

**Trigram** — a GIN index on `name gin_trgm_ops` via the `pg_trgm` extension
catches misspellings. This is what makes `?search=ashwaganda` find
"Ashwagandha Capsules"; it is covered by the smoke test.

When a search term is present and no explicit sort was requested, results are
ordered by relevance (`ts_rank × 2 + similarity`) rather than the default
featured order.

## Reporting views

Created in migration `005` so the CMS dashboard reads them directly instead of
embedding aggregate SQL in a controller:

- **`low_stock_products`** — active, inventory-tracked products at or below
  their restock threshold
- **`daily_sales`** — revenue, order count and average order value per day for
  90 days, excluding cancelled and refunded orders
- **`product_sales_summary`** — units sold and revenue per product

## Migrations

Plain numbered `.sql` files applied in filename order. Each runs inside a
single transaction **together with** the row recording it in
`schema_migrations`, so a migration either applies completely or not at all.

A SHA-256 checksum of each file is stored. Editing a migration that has already
been applied makes the runner refuse to continue:

```
006_block_textarea_type.sql has changed since it was applied
(stored a1b2…, now c3d4…). Create a new migration instead of editing
an applied one, or run "npm run db:reset" in development.
```

Silently diverging environments are far worse than a loud failure. Migration
`006` in this repo exists precisely because of that rule — `004` had already
been applied when the `textarea` block type turned out to be missing from its
CHECK constraint, so the fix is an `ALTER TABLE` in a new file rather than an
edit to the old one.

```bash
npm run db:migrate         # apply pending
npm run db:migrate:status  # list applied / pending
npm run db:reset           # dev only: drop schema, re-apply, re-seed
```
