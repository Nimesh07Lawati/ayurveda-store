-- ============================================================================
-- 002_catalog.sql — categories, products, images and reviews
-- ============================================================================

-- ───────────────────────────── categories ───────────────────────────────────
-- Self-referencing tree (parent_id) so the admin can nest "Oils" under
-- "Body Care" later without a schema change. The storefront currently renders
-- it flat.

CREATE TABLE categories (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug             TEXT        NOT NULL UNIQUE,
  name             TEXT        NOT NULL,
  description      TEXT,
  image_url        TEXT,
  icon             TEXT,
  parent_id        UUID        REFERENCES categories(id) ON DELETE SET NULL,
  sort_order       INTEGER     NOT NULL DEFAULT 0,
  is_active        BOOLEAN     NOT NULL DEFAULT TRUE,
  meta_title       TEXT,
  meta_description TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT categories_not_own_parent CHECK (parent_id IS NULL OR parent_id <> id),
  CONSTRAINT categories_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

CREATE INDEX categories_parent_idx ON categories (parent_id);
CREATE INDEX categories_active_sort_idx ON categories (is_active, sort_order, name);

CREATE TRIGGER categories_set_updated_at
  BEFORE UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ────────────────────────────── products ────────────────────────────────────
-- `rating_average` and `review_count` are denormalised caches maintained by a
-- trigger (see 005). Product listings sort and filter by rating on every page
-- load; recomputing an aggregate over `reviews` each time would be the single
-- most expensive query in the catalogue.
--
-- `search_document` is a generated tsvector giving name/description weighted
-- full-text search without an external search service.

CREATE TABLE products (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug               TEXT          NOT NULL UNIQUE,
  sku                TEXT          NOT NULL UNIQUE,
  name               TEXT          NOT NULL,
  short_description  TEXT          NOT NULL DEFAULT '',
  description        TEXT          NOT NULL DEFAULT '',

  price              NUMERIC(10,2) NOT NULL,
  compare_at_price   NUMERIC(10,2),
  cost_price         NUMERIC(10,2),

  category_id        UUID          REFERENCES categories(id) ON DELETE SET NULL,

  stock_quantity     INTEGER       NOT NULL DEFAULT 0,
  low_stock_threshold INTEGER      NOT NULL DEFAULT 5,
  track_inventory    BOOLEAN       NOT NULL DEFAULT TRUE,
  allow_backorder    BOOLEAN       NOT NULL DEFAULT FALSE,

  -- Ayurveda-specific product detail, shown on the product page.
  benefits           TEXT[]        NOT NULL DEFAULT '{}',
  ingredients        TEXT,
  usage_instructions TEXT,
  dosage             TEXT,
  weight_grams       INTEGER,
  unit_label         TEXT          NOT NULL DEFAULT 'unit',

  badge              TEXT,
  is_active          BOOLEAN       NOT NULL DEFAULT TRUE,
  is_featured        BOOLEAN       NOT NULL DEFAULT FALSE,

  rating_average     NUMERIC(3,2)  NOT NULL DEFAULT 0,
  review_count       INTEGER       NOT NULL DEFAULT 0,
  view_count         INTEGER       NOT NULL DEFAULT 0,
  units_sold         INTEGER       NOT NULL DEFAULT 0,

  meta_title         TEXT,
  meta_description   TEXT,

  published_at       TIMESTAMPTZ,
  created_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),

  CONSTRAINT products_price_non_negative   CHECK (price >= 0),
  CONSTRAINT products_compare_price_higher CHECK (compare_at_price IS NULL OR compare_at_price >= price),
  CONSTRAINT products_stock_non_negative   CHECK (stock_quantity >= 0),
  CONSTRAINT products_rating_range         CHECK (rating_average BETWEEN 0 AND 5),
  CONSTRAINT products_slug_format          CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),

  search_document TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(short_description, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(description, '')), 'C')
  ) STORED
);

CREATE INDEX products_category_idx     ON products (category_id);
CREATE INDEX products_active_idx       ON products (is_active, created_at DESC);
CREATE INDEX products_featured_idx     ON products (is_featured) WHERE is_active AND is_featured;
CREATE INDEX products_price_idx        ON products (price) WHERE is_active;
CREATE INDEX products_rating_idx       ON products (rating_average DESC) WHERE is_active;
CREATE INDEX products_search_idx       ON products USING GIN (search_document);
-- Trigram index for substring/typo-tolerant matching ("ashwaganda" -> "Ashwagandha").
CREATE INDEX products_name_trgm_idx    ON products USING GIN (name gin_trgm_ops);
CREATE INDEX products_low_stock_idx    ON products (stock_quantity)
  WHERE track_inventory AND is_active;

CREATE TRIGGER products_set_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─────────────────────────── product_images ─────────────────────────────────
-- A product has many images; exactly one may be primary, enforced by a
-- partial unique index rather than application logic.

CREATE TABLE product_images (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID        NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url        TEXT        NOT NULL,
  alt_text   TEXT        NOT NULL DEFAULT '',
  sort_order INTEGER     NOT NULL DEFAULT 0,
  is_primary BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX product_images_product_idx ON product_images (product_id, sort_order);
CREATE UNIQUE INDEX product_images_one_primary
  ON product_images (product_id) WHERE is_primary;

-- ─────────────────────────────── reviews ────────────────────────────────────
-- One review per customer per product. `is_verified_purchase` is set at
-- insert time by checking the customer's delivered orders, so the badge on
-- the storefront cannot be faked by editing the review later.

CREATE TABLE reviews (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id           UUID        NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id              UUID        REFERENCES users(id) ON DELETE SET NULL,
  author_name          TEXT        NOT NULL,
  rating               SMALLINT    NOT NULL,
  title                TEXT,
  body                 TEXT        NOT NULL DEFAULT '',
  is_approved          BOOLEAN     NOT NULL DEFAULT FALSE,
  is_verified_purchase BOOLEAN     NOT NULL DEFAULT FALSE,
  helpful_count        INTEGER     NOT NULL DEFAULT 0,
  admin_reply          TEXT,
  admin_replied_at     TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT reviews_rating_range CHECK (rating BETWEEN 1 AND 5)
);

CREATE UNIQUE INDEX reviews_one_per_user_product
  ON reviews (product_id, user_id) WHERE user_id IS NOT NULL;
CREATE INDEX reviews_product_approved_idx ON reviews (product_id, created_at DESC) WHERE is_approved;
CREATE INDEX reviews_moderation_idx ON reviews (created_at DESC) WHERE NOT is_approved;

CREATE TRIGGER reviews_set_updated_at
  BEFORE UPDATE ON reviews
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
