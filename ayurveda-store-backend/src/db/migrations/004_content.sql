-- ============================================================================
-- 004_content.sql — the CMS: settings, content blocks, pages, blog, inbox
-- ============================================================================
--
-- Everything the admin can change about the *site itself* (as opposed to the
-- catalogue) lives here. The storefront reads it through the public /content
-- endpoints, so copy changes need no redeploy.
--
-- Three complementary storage strategies, each chosen for a different shape
-- of content:
--
--   site_settings   one flat key -> JSONB value. Global scalars: store name,
--                   phone, social links, shipping thresholds.
--   content_blocks  (page, key) -> JSONB value. Positional page content: the
--                   home hero headline, the three feature cards, the stats row.
--   pages           slug -> long-form rich text. Whole documents: About,
--                   Privacy Policy, Shipping, Returns.
--
-- Using JSONB for settings and blocks means the admin can add a new slide or
-- a fourth feature card without a migration, while `pages` stays relational
-- because it needs its own slug, SEO fields and publish workflow.

-- ─────────────────────────── site_settings ──────────────────────────────────

CREATE TABLE site_settings (
  key         TEXT PRIMARY KEY,
  value       JSONB       NOT NULL,
  group_name  TEXT        NOT NULL DEFAULT 'general',
  label       TEXT        NOT NULL,
  help_text   TEXT,
  -- Drives which widget the CMS renders for this setting.
  input_type  TEXT        NOT NULL DEFAULT 'text',
  -- Public settings are exposed by GET /api/v1/content/settings; private ones
  -- (API keys, internal thresholds) are only readable inside the CMS.
  is_public   BOOLEAN     NOT NULL DEFAULT TRUE,
  sort_order  INTEGER     NOT NULL DEFAULT 0,
  updated_by  UUID        REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT site_settings_key_format CHECK (key ~ '^[a-z0-9]+(_[a-z0-9]+)*$'),
  CONSTRAINT site_settings_input_type_known CHECK (
    input_type IN ('text', 'textarea', 'number', 'boolean', 'email', 'url', 'image', 'json', 'color', 'select')
  )
);

CREATE INDEX site_settings_group_idx ON site_settings (group_name, sort_order);
CREATE INDEX site_settings_public_idx ON site_settings (key) WHERE is_public;

CREATE TRIGGER site_settings_set_updated_at
  BEFORE UPDATE ON site_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─────────────────────────── content_blocks ─────────────────────────────────
-- `page` groups blocks by the storefront route they render on ('home',
-- 'about', 'global'); `key` identifies the slot within that page
-- ('hero_headline', 'feature_cards'). The pair is unique, which is what lets
-- the frontend ask for exactly one block and get a stable answer.

CREATE TABLE content_blocks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page        TEXT        NOT NULL,
  key         TEXT        NOT NULL,
  label       TEXT        NOT NULL,
  help_text   TEXT,
  -- 'text' | 'richtext' | 'image' | 'list' | 'json' — tells the CMS which
  -- editor to render and the frontend how to interpret `value`.
  block_type  TEXT        NOT NULL DEFAULT 'text',
  value       JSONB       NOT NULL DEFAULT '""'::jsonb,
  sort_order  INTEGER     NOT NULL DEFAULT 0,
  is_active   BOOLEAN     NOT NULL DEFAULT TRUE,
  updated_by  UUID        REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT content_blocks_type_known CHECK (
    block_type IN ('text', 'richtext', 'image', 'list', 'json', 'number', 'boolean', 'url')
  )
);

CREATE UNIQUE INDEX content_blocks_page_key ON content_blocks (page, key);
CREATE INDEX content_blocks_page_idx ON content_blocks (page, sort_order);

CREATE TRIGGER content_blocks_set_updated_at
  BEFORE UPDATE ON content_blocks
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ──────────────────────────────── pages ─────────────────────────────────────
-- Long-form documents. `is_system` marks pages the storefront links to in its
-- footer (privacy, shipping, returns) so the CMS can forbid deleting them —
-- it would leave a dead link — while still allowing the body to be rewritten.

CREATE TABLE pages (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug             TEXT           NOT NULL UNIQUE,
  title            TEXT           NOT NULL,
  excerpt          TEXT,
  body             TEXT           NOT NULL DEFAULT '',
  hero_image_url   TEXT,
  status           publish_status NOT NULL DEFAULT 'draft',
  is_system        BOOLEAN        NOT NULL DEFAULT FALSE,
  meta_title       TEXT,
  meta_description TEXT,
  published_at     TIMESTAMPTZ,
  updated_by       UUID           REFERENCES users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ    NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ    NOT NULL DEFAULT now(),

  CONSTRAINT pages_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

CREATE INDEX pages_status_idx ON pages (status, updated_at DESC);

CREATE TRIGGER pages_set_updated_at
  BEFORE UPDATE ON pages
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ───────────────────────── navigation_items ─────────────────────────────────
-- Header and footer menus, editable without touching the Next.js layout.

CREATE TABLE navigation_items (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  location   TEXT        NOT NULL,
  label      TEXT        NOT NULL,
  url        TEXT        NOT NULL,
  parent_id  UUID        REFERENCES navigation_items(id) ON DELETE CASCADE,
  sort_order INTEGER     NOT NULL DEFAULT 0,
  opens_new_tab BOOLEAN  NOT NULL DEFAULT FALSE,
  is_active  BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT navigation_location_known CHECK (location IN ('header', 'footer_quick_links', 'footer_support', 'footer_legal'))
);

CREATE INDEX navigation_items_location_idx ON navigation_items (location, sort_order) WHERE is_active;

CREATE TRIGGER navigation_items_set_updated_at
  BEFORE UPDATE ON navigation_items
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ──────────────────────────── blog_categories ───────────────────────────────

CREATE TABLE blog_categories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        TEXT        NOT NULL UNIQUE,
  name        TEXT        NOT NULL,
  description TEXT,
  sort_order  INTEGER     NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT blog_categories_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

CREATE TRIGGER blog_categories_set_updated_at
  BEFORE UPDATE ON blog_categories
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ────────────────────────────── blog_posts ──────────────────────────────────
-- `read_minutes` is stored rather than computed on read so the value shown in
-- a listing stays stable; it is recalculated from the body on every save.

CREATE TABLE blog_posts (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug             TEXT           NOT NULL UNIQUE,
  title            TEXT           NOT NULL,
  excerpt          TEXT           NOT NULL DEFAULT '',
  body             TEXT           NOT NULL DEFAULT '',
  cover_image_url  TEXT,
  category_id      UUID           REFERENCES blog_categories(id) ON DELETE SET NULL,
  author_id        UUID           REFERENCES users(id) ON DELETE SET NULL,
  author_name      TEXT           NOT NULL DEFAULT 'AyurVeda Team',
  tags             TEXT[]         NOT NULL DEFAULT '{}',
  status           publish_status NOT NULL DEFAULT 'draft',
  is_featured      BOOLEAN        NOT NULL DEFAULT FALSE,
  read_minutes     INTEGER        NOT NULL DEFAULT 1,
  view_count       INTEGER        NOT NULL DEFAULT 0,
  meta_title       TEXT,
  meta_description TEXT,
  published_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ    NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ    NOT NULL DEFAULT now(),

  CONSTRAINT blog_posts_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT blog_posts_published_has_date CHECK (status <> 'published' OR published_at IS NOT NULL),

  search_document TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(excerpt, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(body, '')), 'C')
  ) STORED
);

CREATE INDEX blog_posts_published_idx ON blog_posts (published_at DESC) WHERE status = 'published';
CREATE INDEX blog_posts_category_idx  ON blog_posts (category_id);
CREATE INDEX blog_posts_tags_idx      ON blog_posts USING GIN (tags);
CREATE INDEX blog_posts_search_idx    ON blog_posts USING GIN (search_document);

CREATE TRIGGER blog_posts_set_updated_at
  BEFORE UPDATE ON blog_posts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─────────────────────────────── faqs ───────────────────────────────────────

CREATE TABLE faqs (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question   TEXT        NOT NULL,
  answer     TEXT        NOT NULL,
  category   TEXT        NOT NULL DEFAULT 'General',
  sort_order INTEGER     NOT NULL DEFAULT 0,
  is_active  BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX faqs_active_idx ON faqs (category, sort_order) WHERE is_active;

CREATE TRIGGER faqs_set_updated_at
  BEFORE UPDATE ON faqs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─────────────────────────── testimonials ───────────────────────────────────

CREATE TABLE testimonials (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_name TEXT        NOT NULL,
  author_role TEXT,
  avatar_url  TEXT,
  quote       TEXT        NOT NULL,
  rating      SMALLINT    NOT NULL DEFAULT 5,
  sort_order  INTEGER     NOT NULL DEFAULT 0,
  is_active   BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT testimonials_rating_range CHECK (rating BETWEEN 1 AND 5)
);

CREATE INDEX testimonials_active_idx ON testimonials (sort_order) WHERE is_active;

CREATE TRIGGER testimonials_set_updated_at
  BEFORE UPDATE ON testimonials
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ───────────────────────── contact_messages ─────────────────────────────────
-- The contact form's inbox, readable in the CMS.

CREATE TABLE contact_messages (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name   TEXT        NOT NULL,
  last_name    TEXT        NOT NULL DEFAULT '',
  email        TEXT        NOT NULL,
  phone        TEXT,
  subject      TEXT        NOT NULL DEFAULT 'General enquiry',
  message      TEXT        NOT NULL,
  is_read      BOOLEAN     NOT NULL DEFAULT FALSE,
  is_archived  BOOLEAN     NOT NULL DEFAULT FALSE,
  admin_note   TEXT,
  replied_at   TIMESTAMPTZ,
  ip_address   TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX contact_messages_inbox_idx ON contact_messages (created_at DESC) WHERE NOT is_archived;
CREATE INDEX contact_messages_unread_idx ON contact_messages (created_at DESC) WHERE NOT is_read AND NOT is_archived;

CREATE TRIGGER contact_messages_set_updated_at
  BEFORE UPDATE ON contact_messages
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ──────────────────────── newsletter_subscribers ────────────────────────────

CREATE TABLE newsletter_subscribers (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email          TEXT        NOT NULL,
  name           TEXT,
  is_subscribed  BOOLEAN     NOT NULL DEFAULT TRUE,
  source         TEXT        NOT NULL DEFAULT 'footer',
  unsubscribed_at TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX newsletter_subscribers_email_key ON newsletter_subscribers (lower(email));

CREATE TRIGGER newsletter_subscribers_set_updated_at
  BEFORE UPDATE ON newsletter_subscribers
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─────────────────────────── media_assets ───────────────────────────────────
-- Catalogue of uploaded files so the CMS can offer a picker instead of asking
-- the admin to remember URLs. The bytes live on disk under `uploads/`.

CREATE TABLE media_assets (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  filename      TEXT        NOT NULL,
  original_name TEXT        NOT NULL,
  url           TEXT        NOT NULL,
  mime_type     TEXT        NOT NULL,
  size_bytes    BIGINT      NOT NULL,
  folder        TEXT        NOT NULL DEFAULT 'media',
  alt_text      TEXT        NOT NULL DEFAULT '',
  uploaded_by   UUID        REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX media_assets_recent_idx ON media_assets (created_at DESC);
CREATE INDEX media_assets_folder_idx ON media_assets (folder, created_at DESC);

-- ──────────────────────────── audit_logs ────────────────────────────────────
-- Who changed what in the CMS. `changes` holds a {before, after} JSONB diff so
-- a bad edit can be understood (and reversed by hand) after the fact.

CREATE TABLE audit_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        REFERENCES users(id) ON DELETE SET NULL,
  user_email  TEXT,
  action      TEXT        NOT NULL,
  entity_type TEXT        NOT NULL,
  entity_id   TEXT,
  entity_label TEXT,
  changes     JSONB,
  ip_address  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX audit_logs_recent_idx ON audit_logs (created_at DESC);
CREATE INDEX audit_logs_entity_idx ON audit_logs (entity_type, entity_id);
CREATE INDEX audit_logs_user_idx   ON audit_logs (user_id, created_at DESC);
